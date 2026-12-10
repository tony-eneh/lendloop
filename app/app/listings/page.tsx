"use client";

import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { FunctionReturnType } from "convex/server";
import { PhotoPicker, uploadPhoto, type PhotoChange } from "@/components/PhotoPicker";
import { CATEGORIES, CONDITIONS, type Category, type Condition } from "@/convex/lib/constants";
import { Badge, Button, Card, Empty, ErrorText, Loading, PageHeader, inputClass } from "@/components/ui";
import { errorMessage } from "@/lib/errors";
import { Pencil, Plus, Save, Trash2 } from "lucide-react";
import { categoryLabel, formatDate } from "@/lib/format";
import { ToolVisual } from "@/components/ToolVisual";
import { ToolboxArt } from "@/components/illustrations";

type ToolInput = { name: string; category: Category; condition: Condition; description: string };
const EMPTY: ToolInput = { name: "", category: "power_tools", condition: "good", description: "" };
type MyTool = FunctionReturnType<typeof api.tools.mine>[number];

export default function ListingsPage() {
  const tools = useQuery(api.tools.mine);
  const remove = useMutation(api.tools.remove);
  const [editing, setEditing] = useState<MyTool | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onDelete(tool: MyTool) {
    if (!confirm(`Remove "${tool.name}"? Pending requests will be declined.`)) return;
    setError(null);
    try {
      await remove({ toolId: tool._id });
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return (
    <>
      <PageHeader title="My listings" subtitle="Tools you are willing to lend." />
      <div className="grid gap-8 md:grid-cols-[1fr_1.4fr]">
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
            tools.map((tool) => (
              <Card key={tool._id}>
                <div className="flex items-start justify-between gap-3">
                  <ToolVisual
                    category={tool.category}
                    name={tool.name}
                    imageUrl={tool.imageUrl}
                    className="h-20 w-20 shrink-0 rounded-md"
                  />
                  <div className="flex-1">
                    <h3 className="font-medium">{tool.name}</h3>
                    <p className="text-xs text-stone-500">
                      {categoryLabel(tool.category)} · {tool.condition} condition
                    </p>
                    {tool.description && <p className="mt-2 text-sm text-stone-600">{tool.description}</p>}
                    <div className="mt-2">
                      {tool.onLoanUntil ? (
                        <Badge tone="amber">On loan until {formatDate(tool.onLoanUntil)}</Badge>
                      ) : (
                        <Badge tone="green">Available</Badge>
                      )}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="secondary" onClick={() => setEditing(tool)}>
                      <Pencil aria-hidden />
                      Edit
                    </Button>
                    <Button variant="danger" onClick={() => onDelete(tool)}>
                      <Trash2 aria-hidden />
                      Delete
                    </Button>
                  </div>
                </div>
              </Card>
            ))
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
  const [photo, setPhoto] = useState<PhotoChange>({ kind: "keep" });
  const [values, setValues] = useState<ToolInput>(
    tool
      ? { name: tool.name, category: tool.category, condition: tool.condition, description: tool.description }
      : EMPTY,
  );
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof ToolInput>(key: K, value: ToolInput[K]) =>
    setValues((v) => ({ ...v, [key]: value }));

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
      setValues(EMPTY);
      setPhoto({ kind: "keep" });
      onDone();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="h-fit">
      <form onSubmit={submit} className="space-y-3">
        <h2 className="font-medium">{tool ? "Edit tool" : "List a tool"}</h2>
        <label className="block text-sm">
          Name
          <input
            required
            maxLength={80}
            value={values.name}
            onChange={(e) => set("name", e.target.value)}
            className={inputClass}
            placeholder="Cordless drill"
          />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm">
            Category
            <select
              value={values.category}
              onChange={(e) => set("category", e.target.value as Category)}
              className={inputClass}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {categoryLabel(c)}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            Condition
            <select
              value={values.condition}
              onChange={(e) => set("condition", e.target.value as Condition)}
              className={inputClass}
            >
              {CONDITIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="block text-sm">
          Short description
          <textarea
            maxLength={500}
            rows={3}
            value={values.description}
            onChange={(e) => set("description", e.target.value)}
            className={inputClass}
            placeholder="18V, two batteries, bits included."
          />
        </label>
        <PhotoPicker currentUrl={tool?.imageUrl ?? null} change={photo} onChange={setPhoto} onError={setError} />
        <ErrorText message={error} />
        <div className="flex gap-2">
          <Button type="submit" disabled={busy}>
            {tool ? <Save aria-hidden /> : <Plus aria-hidden />}
            {tool ? "Save changes" : "List tool"}
          </Button>
          {tool && (
            <Button type="button" variant="secondary" onClick={onDone}>
              Cancel
            </Button>
          )}
        </div>
      </form>
    </Card>
  );
}
