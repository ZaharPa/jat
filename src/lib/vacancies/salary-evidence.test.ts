import { expect, it } from "vitest";
import { hasAmount, namesCurrency } from "./salary-evidence";

it.each([
  ["€2,000 to €2,800", 2800],
  ["2 000–2 800 EUR", 2000],
  ["2\u00a0000 EUR", 2000],
  ["1.500,50 €", 1500.5],
  ["£1,234,567", 1234567],
  ["€18.50 an hour", 18.5],
  ["50.000 €", 50000],
  ["$50-60k", 50000],
  ["$50-60k", 60000],
  ["від 40 тис. грн", 40000],
])("finds in %j the amount %d", (quote, amount) => {
  expect(hasAmount(quote, amount)).toBe(true);
});

it.each([
  ["€2,000 a month", 24000],
  ["€2,000 a month", 200],
  ["competitive salary", 50000],
  ["50 km from Kyiv", 50000],
  ["2000", 2],
])("does not find in %j the amount %d", (quote, amount) => {
  expect(hasAmount(quote, amount)).toBe(false);
});

it.each([
  ["€2,000", "EUR"],
  ["2000 EUR", "EUR"],
  ["40 000 грн", "UAH"],
  ["US$50k", "USD"],
  ["A$90k", "AUD"],
  ["10 000 zł", "PLN"],
  ["NOK 500 000", "NOK"],
])("sees in %j the currency %s", (quote, code) => {
  expect(namesCurrency(quote, code)).toBe(true);
});

it.each([
  ["$50k", "USD"],
  ["US$50k", "AUD"],
  ["500 000 kr", "NOK"],
  ["2000", "EUR"],
  ["EUROPE 2000", "EUR"],
])("does not see in %j the currency %s", (quote, code) => {
  expect(namesCurrency(quote, code)).toBe(false);
});
