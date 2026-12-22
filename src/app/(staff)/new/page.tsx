import { NewJobForm } from "@/components/new-job-form";
export default async function NewJobPage({ searchParams }: { searchParams: Promise<{ plate?: string }> }) {
  return <NewJobForm initialPlate={(await searchParams).plate ?? ""} />;
}
