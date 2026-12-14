import { PublicShell } from "@/components/shell";
export default function L({ children }: { children: React.ReactNode }) {
  // Ohne Fusszeile: die Anmeldung füllt genau einen Bildschirm (AuthStage fill)
  return <PublicShell footer={false}>{children}</PublicShell>;
}
