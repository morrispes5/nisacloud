import { expect, it } from "vitest";
import { parseSearch, searchCursor } from "../../src/lib/search";

const bucket = crypto.randomUUID(),
  file = crypto.randomUUID();
const parse = (query: string) => parseSearch(new URLSearchParams(query));

it("normalizes the term and applies paging defaults", () => {
  expect(parse("q=%20Nilai%20")).toEqual({
    term: "Nilai",
    bucketId: null,
    limit: 25,
    after: [],
  });
  expect(parse("q=")?.term).toBe("");
  expect(parse("")?.term).toBe("");
  expect(parse("q=50%25&bucketId=" + bucket + "&limit=100")).toMatchObject({
    term: "50%",
    bucketId: bucket,
    limit: 100,
  });
});

it("rejects unknown, repeated or out-of-range parameters", () => {
  expect(parse("q=" + "x".repeat(129))).toBeNull();
  expect(parse("q=a&limit=0")).toBeNull();
  expect(parse("q=a&limit=101")).toBeNull();
  expect(parse("q=a&bucketId=bukan-uuid")).toBeNull();
  expect(parse("q=a&sort=name")).toBeNull();
  expect(parse("q=a&q=b")).toBeNull();
});

it("binds cursors to the same case-insensitive term and scope", () => {
  const cursor = searchCursor("Nilai", bucket, ["nilai.pdf", file]);
  expect(
    parse("q=NILAI&bucketId=" + bucket + "&cursor=" + cursor)?.after,
  ).toEqual(["nilai.pdf", file]);
  expect(parse("q=nilai&cursor=" + cursor)).toBeNull();
  expect(parse("q=krs&bucketId=" + bucket + "&cursor=" + cursor)).toBeNull();
  expect(parse("q=&bucketId=" + bucket + "&cursor=" + cursor)).toBeNull();
  expect(parse("q=nilai&cursor=rusak")).toBeNull();
});
