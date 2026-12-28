import { isPreview } from "@/src/cms/client";
import { Preview } from "@/src/cms/Preview";

export default async function ContentLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      {(await isPreview()) && <Preview />}
    </>
  );
}
