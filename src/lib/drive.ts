export type DriveEmbed = { kind: "file" | "folder"; id: string; embedUrl: string };

const ID = "[-\\w]{10,}";

/** Converts Google Drive/Docs share links into Google's embeddable preview URL. */
export function driveEmbed(raw: string | null | undefined): DriveEmbed | null {
  if (!raw) return null;
  let u: URL;
  try { u = new URL(raw.trim()); } catch { return null; }
  const host = u.hostname.replace(/^www\./, "");
  if (host !== "drive.google.com" && host !== "docs.google.com") return null;
  const folder = u.pathname.match(new RegExp(`/folders/(${ID})`));
  if (folder) return { kind: "folder", id: folder[1]!, embedUrl: `https://drive.google.com/embeddedfolderview?id=${folder[1]}#list` };
  const doc = u.pathname.match(new RegExp(`^/(document|spreadsheets|presentation)/d/(${ID})`));
  if (host === "docs.google.com" && doc) return { kind: "file", id: doc[2]!, embedUrl: `https://docs.google.com/${doc[1]}/d/${doc[2]}/preview` };
  const file = u.pathname.match(new RegExp(`/file/d/(${ID})`));
  const id = file?.[1] ?? u.searchParams.get("id");
  if (id && new RegExp(`^${ID}$`).test(id)) return { kind: "file", id, embedUrl: `https://drive.google.com/file/d/${id}/preview` };
  return null;
}
