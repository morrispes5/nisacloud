import Image from "next/image";
import { Link } from "@/i18n/routing";
import { Folder, FileText, FileSpreadsheet, ImageIcon } from "lucide-react";
export function Brand() {
  return (
    <Link href="/" className="brand" aria-label="NisaCloud">
      <Image src="/brand/logo.png" width={32} height={32} unoptimized alt="" />
      NisaCloud
    </Link>
  );
}
export function FileMark({
  name,
  folder = false,
}: {
  name: string;
  folder?: boolean;
}) {
  const type = folder ? "folder" : name.split(".").pop()?.toLowerCase();
  const Icon = folder
    ? Folder
    : type === "xlsx"
      ? FileSpreadsheet
      : type === "jpg"
        ? ImageIcon
        : FileText;
  return (
    <span aria-hidden className={"mark kind-" + type}>
      <Icon size={20} fill={folder ? "currentColor" : "none"} />
    </span>
  );
}
