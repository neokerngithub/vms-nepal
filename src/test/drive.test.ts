import { describe, expect, it } from "vitest";
import { driveEmbed } from "@/lib/drive";

const id = "1AbCdEfGhIjKlMnOp";
describe("driveEmbed", () => {
  it("file view link", () => expect(driveEmbed(`https://drive.google.com/file/d/${id}/view?usp=sharing`)?.embedUrl).toBe(`https://drive.google.com/file/d/${id}/preview`));
  it("open?id link", () => expect(driveEmbed(`https://drive.google.com/open?id=${id}`)?.id).toBe(id));
  it("uc?id link", () => expect(driveEmbed(`https://drive.google.com/uc?id=${id}&export=download`)?.kind).toBe("file"));
  it("folder link", () => expect(driveEmbed(`https://drive.google.com/drive/folders/${id}`)?.embedUrl).toBe(`https://drive.google.com/embeddedfolderview?id=${id}#list`));
  it("google sheet", () => expect(driveEmbed(`https://docs.google.com/spreadsheets/d/${id}/edit`)?.embedUrl).toBe(`https://docs.google.com/spreadsheets/d/${id}/preview`));
  it("non-drive link", () => expect(driveEmbed("https://example.com/rates.pdf")).toBeNull());
});
