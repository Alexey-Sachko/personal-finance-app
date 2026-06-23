import { describe, it, expect } from "vitest";
import {
  parseCsv,
  toTable,
  parseDate,
  parseAmount,
  mapRows,
  guessMapping,
  type ColumnMapping,
} from "./csv";

describe("parseCsv", () => {
  it("parses simple rows", () => {
    expect(parseCsv("a,b,c\n1,2,3")).toEqual([
      ["a", "b", "c"],
      ["1", "2", "3"],
    ]);
  });

  it("handles quoted fields with commas and escaped quotes", () => {
    const text = 'date,note\n2026-06-01,"Кафе, обед"\n2026-06-02,"Say ""hi"""';
    expect(parseCsv(text)).toEqual([
      ["date", "note"],
      ["2026-06-01", "Кафе, обед"],
      ["2026-06-02", 'Say "hi"'],
    ]);
  });

  it("handles CRLF line endings and a trailing newline", () => {
    expect(parseCsv("a,b\r\n1,2\r\n")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });

  it("strips a leading BOM", () => {
    expect(parseCsv("﻿a,b\n1,2")[0]).toEqual(["a", "b"]);
  });
});

describe("toTable", () => {
  it("splits headers from data and trims headers", () => {
    const table = toTable(parseCsv(" date , amount \n2026-06-01,100"));
    expect(table.headers).toEqual(["date", "amount"]);
    expect(table.rows).toEqual([["2026-06-01", "100"]]);
  });
});

describe("parseDate", () => {
  it("parses ISO", () => {
    expect(parseDate("2026-06-23")?.getFullYear()).toBe(2026);
    expect(parseDate("2026-06-23")?.getMonth()).toBe(5);
    expect(parseDate("2026-06-23")?.getDate()).toBe(23);
  });
  it("parses dd.mm.yyyy and dd/mm/yyyy", () => {
    expect(parseDate("23.06.2026")?.getDate()).toBe(23);
    expect(parseDate("23/06/2026")?.getMonth()).toBe(5);
  });
  it("expands two-digit years", () => {
    expect(parseDate("01.01.26")?.getFullYear()).toBe(2026);
  });
  it("returns null on garbage", () => {
    expect(parseDate("not a date")).toBeNull();
    expect(parseDate("")).toBeNull();
  });
});

describe("parseAmount", () => {
  it("parses plain numbers", () => {
    expect(parseAmount("1234.56")).toBe(1234.56);
  });
  it("parses ru/eu style 1.234,56", () => {
    expect(parseAmount("1.234,56")).toBe(1234.56);
  });
  it("parses comma decimal", () => {
    expect(parseAmount("100,50")).toBe(100.5);
  });
  it("handles negatives and parentheses", () => {
    expect(parseAmount("-200")).toBe(-200);
    expect(parseAmount("(200)")).toBe(-200);
  });
  it("strips currency symbols", () => {
    expect(parseAmount("1 000 ₽")).toBe(1000);
  });
  it("returns null on garbage", () => {
    expect(parseAmount("abc")).toBeNull();
    expect(parseAmount("")).toBeNull();
  });
});

describe("mapRows", () => {
  const mapping: ColumnMapping = { date: 0, amount: 1, note: 2 };

  it("maps valid rows and infers type from sign", () => {
    const rows = [
      ["2026-06-01", "-300", "Продукты"],
      ["2026-06-02", "1000", "Зарплата"],
    ];
    const { parsed, errors } = mapRows(rows, mapping);
    expect(errors).toHaveLength(0);
    expect(parsed[0]).toMatchObject({ amount: 300, type: "expense", note: "Продукты" });
    expect(parsed[1]).toMatchObject({ amount: 1000, type: "income", note: "Зарплата" });
  });

  it("collects bad rows without throwing and keeps the good ones", () => {
    const rows = [
      ["2026-06-01", "-300", "ok"],
      ["bad-date", "100", "x"],
      ["2026-06-03", "not-a-number", "y"],
      ["2026-06-04", "0", "zero"],
      ["2026-06-05", "-50", "ok2"],
    ];
    const { parsed, errors } = mapRows(rows, mapping);
    expect(parsed).toHaveLength(2);
    expect(errors).toHaveLength(3);
    expect(errors.map((e) => e.rowIndex)).toEqual([1, 2, 3]);
    expect(errors[0].reason).toContain("дату");
    expect(errors[1].reason).toContain("сумму");
    expect(errors[2].reason).toContain("Нулевая");
  });

  it("uses an explicit type column when provided", () => {
    const m: ColumnMapping = { date: 0, amount: 1, type: 2 };
    const rows = [
      ["2026-06-01", "300", "расход"],
      ["2026-06-02", "1000", "income"],
      ["2026-06-03", "50", "что-то"],
    ];
    const { parsed, errors } = mapRows(rows, m);
    expect(parsed[0].type).toBe("expense");
    expect(parsed[1].type).toBe("income");
    expect(errors).toHaveLength(1);
    expect(errors[0].reason).toContain("тип");
  });
});

describe("guessMapping", () => {
  it("guesses columns from header names (en + ru)", () => {
    expect(guessMapping(["Date", "Amount", "Type", "Description"])).toEqual({
      date: 0,
      amount: 1,
      type: 2,
      note: 3,
    });
    expect(guessMapping(["Дата", "Сумма", "Назначение"])).toEqual({
      date: 0,
      amount: 1,
      note: 2,
    });
  });
});
