import { notFound } from "next/navigation";
import { JobEditor } from "@/components/job-editor";
import { codes, FAULTS } from "@/lib/catalog";
import { getJob, vehicleAlerts } from "@/lib/jobs";
import { listUsers } from "@/lib/users";
import { requireUser } from "@/lib/http";

export default async function JobPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ step?: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  let data;
  try { data = getJob(id); } catch { notFound(); }
  // Asking about every fault code gives the "seen before" list the editor needs while the technician is still choosing.
  const alerts = vehicleAlerts(data.vehicle.id, { ...data.job, faults: codes(FAULTS) });
  const staff = listUsers().filter((u) => u.active || u.id === data.job.technicianId).map(({ id, name }) => ({ id, name }));
  return <JobEditor key={id} data={data} alerts={alerts} staff={staff} canDelete={user.role === "owner"} initialStep={(await searchParams).step} />;
}
