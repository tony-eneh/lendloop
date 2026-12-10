import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

crons.daily("sweep unattached photo uploads", { hourUTC: 3, minuteUTC: 0 }, internal.images.sweepOrphans);

export default crons;
