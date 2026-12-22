import { expect, test } from "bun:test";
import { alternarMusica, corpoTrocarVideo, limiteMusicasDoVideo } from "./editorVideo";

const item = { rowIndex: 5, fields: { topicId: "video_1", videoUrl: "https://a", musicasVinculadas: "Ana - A; Ana - B" } };

test("só manda o que mudou; sem mudança, nenhuma chamada", () => {
  expect(corpoTrocarVideo(item, "https://a", ["Ana - A", "Ana - B"])).toBeNull();
  expect(corpoTrocarVideo(item, " ", [])).toBeNull();
  expect(corpoTrocarVideo(item, "https://b", ["Ana - A", "Ana - B"])).toEqual({ rowIndex: 5, topicId: "video_1", videoUrl: "https://b" });
  expect(corpoTrocarVideo(item, "https://a", ["Ana - C"])).toEqual({ rowIndex: 5, topicId: "video_1", musicasVinculadas: ["Ana - C"] });
});
test("Music Video troca a música num toque; os outros tipos aceitam até 3 e nunca ficam sem nenhuma", () => {
  expect(limiteMusicasDoVideo(" music video ")).toBe(1);
  expect(limiteMusicasDoVideo("Live")).toBe(3);
  expect(alternarMusica(["A"], "B", 1)).toEqual(["B"]);
  expect(alternarMusica(["A"], "A", 1)).toEqual(["A"]);
  expect(alternarMusica(["A", "B", "C"], "D", 3)).toEqual(["A", "B", "C"]);
  expect(alternarMusica(["A", "B"], "A", 3)).toEqual(["B"]);
});
