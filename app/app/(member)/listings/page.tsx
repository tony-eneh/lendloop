"use client";

import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { Pencil, Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { CATEGORIES, CONDITIONS, type Category, type Condition } from "@/convex/lib/constants";
import { CategoryIcon } from "@/components/category";
import { ConfirmAction, Empty, ErrorText, Loading, PageHeader, ToneBadge } from "@/components/common";
import { ToolboxArt } from "@/components/illustrations";
import { PresenceItem, PresenceList } from "@/components/motion";
import { PhotoPicker, uploadPhoto, type PhotoChange } from "@/components/PhotoPicker";
import { ToolVisual } from "@/components/ToolVisual";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { errorMessage } from "@/lib/errors";
import { categoryLabel, formatDate } from "@/lib/format";

type ToolInput = { name: string; category: Category; condition: Condition; description: string };
type MyTool = FunctionReturnType<typeof api.tools.mine>[number];
const EMPTY: ToolInput = { name: "", category: "power_tools", condition: "good", description: "" };

export default function ListingsPage() {
  const tools = useQuery(api.tools.mine);
  const remove = useMutation(api.tools.remove);
  const [editing, setEditing] = useState<MyTool | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onDelete(tool: MyTool) {
    setError(null);
    try {
      await remove({ toolId: tool._id });
      toast.success(`Removed ${tool.name}`);
      if (editing?._id === tool._id) setEditing(null);
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return (
    <>
      <PageHeader title="My listings" subtitle="Tools you are willing to lend." />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-8">
        <ToolForm key={editing?._id ?? "new"} tool={editing} onDone={() => setEditing(null)} />
        <div className="space-y-3">
          <ErrorText message={error} />
          {tools === undefined ? (
            <Loading />
          ) : tools.length === 0 ? (
            <Empty art={<ToolboxArt />} title="Your toolbox is empty">
              List a tool with the form and neighbors can ask to borrow it.
            </Empty>
          ) : (
            <PresenceList className="space-y-3">
              {tools.map((tool) => (
                <PresenceItem key={tool._id}>
                  <Card size="sm">
                    <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-start">
                      <div className="flex min-w-0 flex-1 gap-3">
                        <ToolVisual
                          category={tool.category}
                          name={tool.name}
                          imageUrl={tool.imageUrl}
                          className="size-20 shrink-0 rounded-lg"
                        />
                        <div className="min-w-0 space-y-1">
                          <h3 className="font-medium">{tool.name}</h3>
                          <p className="text-xs text-muted-foreground">
                            {categoryLabel(tool.category)} · {tool.condition} condition
                          </p>
                          {tool.description && <p className="text-sm text-muted-foreground">{tool.description}</p>}
                          {tool.onLoanUntil ? (
                            <ToneBadge tone="amber">On loan until {formatDate(tool.onLoanUntil)}</ToneBadge>
                          ) : (
                            <ToneBadge tone="green">Available</ToneBadge>
                          )}
                        </div>
                      </div>
                      <div className="flex gap-2 [&>*]:flex-1 sm:shrink-0 sm:[&>*]:flex-none">
                        <Button variant="outline" onClick={() => setEditing(tool)}>
                          <Pencil aria-hidden />
                          Edit
                        </Button>
                        <ConfirmAction
                          title={`Remove "${tool.name}"?`}
                          description="Pending requests for it will be declined and the borrowers notified."
                          confirmLabel="Remove"
                          onConfirm={() => onDelete(tool)}
                          trigger={
                            <Button variant="destructive">
                              <Trash2 aria-hidden />
                              Delete
                            </Button>
                          }
                        />
                      </div>
                    </CardContent>
                  </Card>
                </PresenceItem>
              ))}
            </PresenceList>
          )}
        </div>
      </div>
    </>
  );
}

function ToolForm({ tool, onDone }: { tool: MyTool | null; onDone: () => void }) {
  const create = useMutation(api.tools.create);
  const update = useMutation(api.tools.update);
  const generateUploadUrl = useMutation(api.tools.generateUploadUrl);
  const [values, setValues] = useState<ToolInput>(
    tool
      ? { name: tool.name, category: tool.category, condition: tool.condition, description: tool.description }
      : EMPTY,
  );
  const [photo, setPhoto] = useState<PhotoChange>({ kind: "keep" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof ToolInput>(key: K, value: ToolInput[K]) => setValues((v) => ({ ...v, [key]: value }));

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      // Upload first, then attach: the mutation re-validates the file server-side.
      let imageId: Id<"_storage"> | null | undefined;
      if (photo.kind === "replace") {
        imageId = (await uploadPhoto(await generateUploadUrl(), photo.file)) as Id<"_storage">;
      } else if (photo.kind === "remove") {
        imageId = null;
      }
      if (tool) await update({ toolId: tool._id, ...values, ...(imageId !== undefined ? { imageId } : {}) });
      else await create({ ...values, ...(imageId ? { imageId } : {}) });
      toast.success(tool ? "Changes saved" : `${values.name} is listed`);
      setValues(EMPTY);
      setPhoto({ kind: "keep" });
      onDone();
    } catch (e) {
      setError(e instanceof Error && e.message.startsWith("Photo upload") ? e.message : errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="h-fit">
      <CardHeader>
        <CardTitle>{tool ? "Edit tool" : "List a tool"}</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="tool-name">Name</Label>
            <Input
              id="tool-name"
              required
              maxLength={80}
              value={values.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="Cordless drill"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="tool-category">Category</Label>
              <Select value={values.category} onValueChange={(v) => set("category", v as Category)}>
                <SelectTrigger id="tool-category" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      <CategoryIcon category={c} />
                      {categoryLabel(c)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tool-condition">Condition</Label>
              <Select value={values.condition} onValueChange={(v) => set("condition", v as Condition)}>
                <SelectTrigger id="tool-condition" className="w-full capitalize">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CONDITIONS.map((c) => (
                    <SelectItem key={c} value={c} className="capitalize">
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="tool-description">Short description</Label>
            <Textarea
              id="tool-description"
              maxLength={500}
              rows={3}
              value={values.description}
              onChange={(e) => set("description", e.target.value)}
              placeholder="18V, two batteries, bits included."
            />
          </div>
          <PhotoPicker currentUrl={tool?.imageUrl ?? null} change={photo} onChange={setPhoto} onError={setError} />
          <ErrorText message={error} />
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="submit" disabled={busy}>
              {tool ? <Save aria-hidden /> : <Plus aria-hidden />}
              {tool ? "Save changes" : "List tool"}
            </Button>
            {tool && (
              <Button type="button" variant="outline" onClick={onDone}>
                Cancel
              </Button>
            )}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
