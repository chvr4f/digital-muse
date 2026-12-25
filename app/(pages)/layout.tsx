import SiteShell from "@/components/ui/SiteShell";

export default function PagesLayout({ children }: { children: React.ReactNode }) {
  return <SiteShell>{children}</SiteShell>;
}
