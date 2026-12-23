"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import type { Dictionary, PricingGroup, PricingOption, PricingService } from "@/content/types";
import { cn } from "@/lib/cn";
import { reveal } from "@/lib/motion";
import { Container } from "@/components/ui/Container";
import { PointerGlow } from "@/components/motion/PointerGlow";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { Button } from "@/components/ui/Button";

type PricingSectionProps = {
  pricing: Dictionary["pricing"];
  locale: string;
};

type SingleGroup = Extract<PricingGroup, { kind: "single" }>;
type SliderGroup = Extract<PricingGroup, { kind: "slider" }>;
type UnitChoiceGroup = Extract<PricingGroup, { kind: "unitChoice" }>;

const fmt = (value: number) => new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 }).format(value);
const round5k = (value: number) => Math.round(value / 5000) * 5000;

/** Русские формы: 1 процесс / 2–4 процесса / 5+ процессов. Для EN формы few и many совпадают. */
function plural(n: number, noun: { one: string; few: string; many: string }) {
  const mod100 = n % 100;
  const mod10 = n % 10;
  if (mod10 === 1 && mod100 !== 11) return noun.one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return noun.few;
  return noun.many;
}

const omitPrefix = <T,>(record: Record<string, T>, prefix: string): Record<string, T> =>
  Object.fromEntries(Object.entries(record).filter(([key]) => !key.startsWith(prefix))) as Record<string, T>;

/** Ключ состояния для группы конкретной услуги или общих параметров. */
const groupKey = (serviceId: string | "common", group: PricingGroup) => `${serviceId}:${group.id}`;

/**
 * Калькулятор стоимости (задание Паши, шаг №9). Старт — 0 ₽: пока параметры не
 * выбраны, панель объясняет, что делать. Для проектных услуг считается вилка
 * бюджета (база + 20%) и срок в неделях, а бонусная лестница начисляет
 * бесплатный SLA по нижней границе расчёта.
 */
export function PricingSection({ pricing, locale }: PricingSectionProps) {
  const [serviceId, setServiceId] = useState(pricing.services[0]?.id ?? "");
  const [singlePick, setSinglePick] = useState<Record<string, string>>({});
  const [multiPick, setMultiPick] = useState<Record<string, Set<string>>>({});
  const [unitChoices, setUnitChoices] = useState<Record<string, string[]>>({});
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [termId, setTermId] = useState<Record<string, string>>({});
  const [openAccordions, setOpenAccordions] = useState<Record<string, boolean>>({});
  const [openUnits, setOpenUnits] = useState<Record<string, number | null>>({});

  const service: PricingService | undefined =
    pricing.services.find((item) => item.id === serviceId) ?? pricing.services[0];

  const singleOf = (key: string, group: SingleGroup, activated = true): string | null => {
    const saved = singlePick[key];
    if (saved) return saved;
    if (group.requireSelection) return null;
    if (!activated) return null;
    return group.defaultId ?? group.options[0]?.id ?? null;
  };

  const pickSingle = (key: string, optionId: string) => setSinglePick((prev) => ({ ...prev, [key]: optionId }));

  const pickedOf = (key: string) => multiPick[key] ?? new Set<string>();

  const togglePicked = (key: string, optionId: string) => {
    setMultiPick((prev) => {
      const next = new Set(prev[key] ?? []);
      if (next.has(optionId)) next.delete(optionId);
      else next.add(optionId);
      return { ...prev, [key]: next };
    });
  };

  /** Эффективные выборы по каждой единице (новые единицы получают вариант по умолчанию). */
  const unitOptionsOf = (key: string, group: UnitChoiceGroup, n: number): PricingOption[] => {
    const saved = unitChoices[key] ?? [];
    return Array.from({ length: Math.max(0, n) }, (_, index) => {
      const id = saved[index] ?? group.defaultId ?? group.options[0]?.id ?? "";
      return group.options.find((option) => option.id === id) ?? group.options[0];
    }).filter((option): option is PricingOption => Boolean(option));
  };

  const setUnitChoice = (key: string, group: UnitChoiceGroup, index: number, optionId: string) => {
    setUnitChoices((prev) => {
      const saved = [...(prev[key] ?? [])];
      saved[index] = optionId;
      return { ...prev, [key]: saved };
    });
  };

  /** Приводит список выборов единиц к длине ползунка (обрезка/дополнение дефолтом). */
  const syncUnitChoices = (svcId: string, group: UnitChoiceGroup, n: number) => {
    const key = `${svcId}:${group.id}`;
    setUnitChoices((prev) => {
      const saved = prev[key] ?? [];
      const next = Array.from({ length: Math.max(0, n) }, (_, index) => {
        const id = saved[index] ?? group.defaultId ?? group.options[0]?.id ?? "";
        return id;
      });
      if (next.every((id, index) => id === saved[index]) && next.length === saved.length) return prev;
      return { ...prev, [key]: next };
    });
  };

  const qtyOf = (group: SliderGroup) => {
    const value = quantities[`${service?.id ?? ""}:${group.id}`];
    return value === undefined ? group.min : Math.min(Math.max(value, group.min), group.max);
  };

  /** Ползунок может пропускать значение (1 у интеграций: 0 → 2 → … → 0). */
  const changeQty = (key: string, group: SliderGroup, raw: number) => {
    let value = raw;
    if (group.skipValue !== undefined && value === group.skipValue) {
      const prev = quantities[key] ?? group.min;
      value = prev < group.skipValue ? group.skipValue + 1 : Math.max(group.min, group.skipValue - 1);
    }
    setQuantities((prev) => ({ ...prev, [key]: value }));
    // Синхронизируем зависимые списки: чипсы систем и выборы по единицам.
    const chips = service?.groups.find(
      (candidate): candidate is Extract<PricingGroup, { kind: "multi" }> =>
        candidate.kind === "multi" && candidate.syncsWithQty === true,
    );
    if (chips) {
      const chipsKey = groupKey(service.id, chips);
      const chosen = Array.from(multiPick[chipsKey] ?? []);
      if (chosen.length > value) {
        setMultiPick((prev) => ({ ...prev, [chipsKey]: new Set(chosen.slice(0, value)) }));
      }
    }
    const unitChoice = service?.groups.find(
      (candidate): candidate is UnitChoiceGroup => candidate.kind === "unitChoice" && candidate.syncsWithQty === true,
    );
    if (unitChoice) syncUnitChoices(service.id, unitChoice, value);
  };

  const termOf = (svc: PricingService) => {
    if (!svc.terms) return null;
    const sla = svc.groups.find((group): group is SingleGroup => group.kind === "single");
    const packageChosen = sla ? Boolean(singlePick[groupKey(svc.id, sla)]) : false;
    if (!packageChosen) return null;
    return svc.terms.find((item) => item.id === (termId[svc.id] ?? svc.defaultTermId)) ?? svc.terms[0] ?? null;
  };

  const priceOfSingle = (svc: PricingService, groupId: string, activated: boolean) => {
    const group = svc.groups.find((item): item is SingleGroup => item.kind === "single" && item.id === groupId);
    if (!group) return 0;
    const id = singleOf(groupKey(svc.id, group), group, activated);
    const option = group.options.find((item) => item.id === id);
    return option?.price ?? 0;
  };

  const sliderCalc = (svc: PricingService, group: SliderGroup, activated: boolean) => {
    const n = qtyOf(group);
    if (n <= 0 || !group.pricing) return { n, sum: 0 };
    if (group.pricing.mode === "firstPlus") {
      const sum = group.pricing.firstPrice + Math.max(0, n - group.pricing.firstUnits) * group.pricing.nextPrice;
      return { n, sum };
    }
    const unit = group.pricing.unitPriceFrom
      ? priceOfSingle(svc, group.pricing.unitPriceFrom, activated)
      : (group.pricing.unitPrice ?? 0);
    const discount = group.pricing.extraDiscount ?? 1;
    const sum = unit + (n - 1) * unit * discount;
    return { n, sum };
  };

  const optionPrice = (option: PricingOption) => option.price ?? 0;

  /** Услуга активна: ползунок сдвинут или обязательный радио-вариант выбран. */
  const serviceActive = (() => {
    if (!service) return false;
    const slider = service.groups.find((group): group is SliderGroup => group.kind === "slider");
    if (slider) return sliderCalc(service, slider, true).n > 0;
    const required = service.groups.find(
      (group): group is SingleGroup => group.kind === "single" && group.requireSelection === true,
    );
    if (required) return Boolean(singlePick[groupKey(service.id, required)]);
    return false;
  })();

  const breakdown = (() => {
    const lines: string[] = [];
    let total = 0;
    let systemsCost = 0;
    let weeksMin = 0;
    let weeksMax = 0;
    const addWeeks = (weeks?: [number, number]) => {
      if (!weeks) return;
      weeksMin += weeks[0];
      weeksMax += weeks[1];
    };
    const applyPercent = (percent: { of: "systems" | "total"; value: number; min?: number }) => {
      const base = percent.of === "systems" ? systemsCost : total;
      return Math.max(Math.round((base * percent.value) / 100), percent.min ?? 0);
    };
    const isActive = serviceActive;

    if (service && service.kind === "project") {
      addWeeks(service.baseWeeks);

      // Ползунки считаем первыми: их суммы — база для процентных опций.
      const hasUnitChoice = service.groups.some((group) => group.kind === "unitChoice");
      const sliderLines: { group: SliderGroup; n: number; sum: number }[] = [];
      for (const group of service.groups) {
        if (group.kind !== "slider") continue;
        const { n, sum } = sliderCalc(service, group, isActive);
        if (n <= 0) continue;
        if (group.pricing?.mode === "firstPlus") systemsCost = sum;
        total += sum;
        sliderLines.push({ group, n, sum });
        if (group.pricing?.mode === "perUnit" && group.weeksPerExtra && n > Math.max(group.min, 1)) {
          const extra = n - Math.max(group.min, 1);
          addWeeks([group.weeksPerExtra[0] * extra, group.weeksPerExtra[1] * extra]);
        }
      }

      // Остальные группы — в порядке данных.
      for (const group of service.groups) {
        if (group.kind === "slider") {
          if (hasUnitChoice) continue; // сумму и строку печатает группа unitChoice
          const item = sliderLines.find((line) => line.group.id === group.id);
          if (!item) continue;
          let names = "";
          const chips = service.groups.find(
            (candidate): candidate is Extract<PricingGroup, { kind: "multi" }> =>
              candidate.kind === "multi" && candidate.syncsWithQty === true,
          );
          if (chips) {
            const chosen = chips.options.filter((option) => pickedOf(groupKey(service.id, chips)).has(option.id));
            const shown = chosen.slice(0, item.n);
            if (shown.length > 0) names = ` (${shown.map((option) => option.short ?? option.name).join(", ")})`;
          }
          lines.push(`${item.n} ${plural(item.n, group.unitNoun)}${names} · ${fmt(item.sum)} ₽`);
          continue;
        }
        if (group.revealedWithService && !isActive) continue;
        const key = groupKey(service.id, group);
        if (group.kind === "unitChoice") {
          const qtyGroup = service.groups.find((candidate): candidate is SliderGroup => candidate.kind === "slider");
          const n = qtyGroup ? qtyOf(qtyGroup) : 0;
          if (n <= 0) continue;
          const units = unitOptionsOf(key, group, n);
          const names = units.map((option) => option.name.split(" — ")[0]).join(", ");
          const sum =
            units.reduce((acc, option, index) => acc + (option.price ?? 0) * (index === 0 ? 1 : (group.extraDiscount ?? 1)), 0);
          total += sum;
          for (const option of units) addWeeks(option.weeks);
          lines.push(`${n} ${plural(n, group.unitNoun)} (${names}) · ${fmt(sum)} ₽`);
          continue;
        }
        if (group.kind === "single") {
          const option = group.options.find((item) => item.id === singleOf(key, group, isActive));
          if (!option) continue;
          const price = optionPrice(option);
          addWeeks(option.weeks);
          // Эта радио-группа задаёт цену единицы ползунка — деньги уже в строке ползунка.
          const isUnitBase = service.groups.some(
            (item) => item.kind === "slider" && item.pricing?.mode === "perUnit" && item.pricing.unitPriceFrom === group.id,
          );
          if (isUnitBase) {
            lines.push(`${group.label}: ${option.name}`);
          } else if (option.percent) {
            const add = applyPercent(option.percent);
            total += add;
            lines.push(`+ ${option.name} · +${option.percent.value}% · +${fmt(add)} ₽`);
          } else {
            total += price;
            lines.push(`${group.label}: ${option.name} · ${price > 0 ? `${fmt(price)} ₽` : pricing.includedLabel}`);
          }
        }
        if (group.kind === "multi") {
          const selected = pickedOf(key);
          const chosen = group.options.filter((option) => selected.has(option.id));
          if (group.firstFree !== undefined) {
            const extraCount = Math.max(0, chosen.length - group.firstFree);
            const unitPrice = optionPrice(chosen[0] ?? group.options[0]);
            const add = extraCount * unitPrice;
            total += add;
            if (chosen.length === 0) {
              lines.push(`${group.label}: один — на выбор · ${pricing.includedLabel}`);
            } else {
              const names = chosen.map((option) => option.name).join(", ");
              lines.push(
                `${group.label}: ${names} · ${add > 0 ? `+${fmt(add)} ₽ (первый — ${pricing.includedLabel})` : pricing.includedLabel}`,
              );
            }
            continue;
          }
          for (const option of chosen) {
            const price = optionPrice(option);
            if (price <= 0) continue;
            total += price;
            addWeeks(option.weeks);
            lines.push(`+ ${option.name} · +${fmt(price)} ₽`);
          }
        }
      }
    }

    if (service && service.kind === "subscription") {
      const sla = service.groups.find((group): group is SingleGroup => group.kind === "single");
      const option = sla
        ? sla.options.find((item) => item.id === singleOf(groupKey(service.id, sla), sla, true))
        : undefined;
      if (option) {
        const rate = option.price ?? 0;
        const term = termOf(service);
        const months = term?.months ?? 1;
        total = Math.round(rate * months * (1 - (term?.discount ?? 0)));
        const shortName = option.name.split(" — ")[0];
        lines.push(`Пакет «${shortName}» · ${fmt(rate)} ₽${pricing.perMonthSuffix}`);
        lines.push(
          `${pricing.termLabel}: ${term?.name ?? ""}${term?.discount ? ` · скидка ${Math.round(term.discount * 100)}%` : ""}`,
        );
        if (term?.bonus) lines.push(`${pricing.includedPrefix}: ${term.bonus}`);
      }
    }

    // Общие параметры проекта — только для проектных услуг.
    if (service && service.kind === "project" && !pricing.commonHiddenFor.includes(service.id)) {
      for (const group of pricing.commonGroups) {
        const key = groupKey("common", group);
        if (group.kind === "slider") continue;
        const isSingle = group.kind === "single";
        const selected = isSingle ? new Set([singleOf(key, group, true) ?? ""]) : pickedOf(key);
        for (const option of group.options) {
          if (!selected.has(option.id)) continue;
          if (option.percent) {
            const add = applyPercent(option.percent);
            total += add;
            lines.push(`+ ${option.name} · +${option.percent.value}% · +${fmt(add)} ₽`);
          } else {
            const price = optionPrice(option);
            total += price;
            lines.push(`${group.label}: ${option.name} · ${price > 0 ? `${fmt(price)} ₽` : pricing.includedLabel}`);
          }
        }
      }
    }

    if (service?.includes) lines.push(`${pricing.includedPrefix}: ${service.includes}`);

    return { lines, total, weeksMin, weeksMax };
  })();

  const isSubscription = service?.kind === "subscription";
  const term = service ? termOf(service) : null;
  const isEmpty = breakdown.total <= 0;

  const budgetMin = round5k(breakdown.total);
  const budgetMax = round5k(breakdown.total * 1.2);

  const weeksLabel =
    !isSubscription && !isEmpty && breakdown.weeksMax > 0
      ? `${breakdown.weeksMin}–${breakdown.weeksMax} ${plural(breakdown.weeksMax, pricing.weekNoun)}`
      : null;

  /** Бесплатный SLA по нижней границе расчёта (последний подходящий уровень). */
  const freeSla = (() => {
    if (isSubscription || isEmpty) return null;
    let match = pricing.freeSlaTiers[0];
    for (const tier of pricing.freeSlaTiers) {
      if (budgetMin >= tier.min) match = tier;
    }
    return match ?? null;
  })();

  /** Подписка: месячная ставка, сумма за период и выгода. */
  const subscriptionDetails = (() => {
    if (!isSubscription || !service || !term || isEmpty) return null;
    const sla = service.groups.find((group): group is SingleGroup => group.kind === "single");
    const option = sla?.options.find((item) => item.id === singleOf(groupKey(service.id, sla), sla, true));
    const rate = option?.price ?? 0;
    const months = term.months;
    const savings = Math.max(0, rate * months - breakdown.total);
    return { months, total: breakdown.total, savings, monthly: Math.round(breakdown.total / months) };
  })();

  const resetService = (svcId: string) => {
    const prefix = `${svcId}:`;
    setSinglePick((prev) => omitPrefix(prev, prefix));
    setMultiPick((prev) => omitPrefix(prev, prefix));
    setQuantities((prev) => omitPrefix(prev, prefix));
    setTermId((prev) => omitPrefix(prev, prefix));
  };

  const saveConfig = () => {
    const parts: string[] = [];
    if (service) parts.push(`Услуга: ${service.name}`);
    parts.push(...breakdown.lines);
    if (isSubscription && subscriptionDetails && term) {
      parts.push(
        `Ставка: ${fmt(subscriptionDetails.monthly)} ₽${pricing.perMonthSuffix} · период: ${term.name.toLowerCase()}`,
      );
    } else {
      parts.push(`Ориентир: ${fmt(budgetMin)} – ${fmt(budgetMax)} ₽`);
      if (weeksLabel) parts.push(`Срок: ${weeksLabel}`);
      if (freeSla) parts.push(`Бонус: ${freeSla.months} мес. SLA бесплатно`);
    }
    try {
      window.sessionStorage.setItem("graftsoft-pricing-config", parts.join("\n"));
    } catch {
      // Хранилище недоступно — просто перейдём к форме без конфигурации.
    }
  };

  const clearConfig = () => {
    try {
      window.sessionStorage.removeItem("graftsoft-pricing-config");
    } catch {
      // игнорируем
    }
  };

  return (
    <section id="pricing" aria-labelledby="pricing-title" className="section-space relative bg-surface">
      <Container>
        <SectionHeading id="pricing-title" eyebrow={pricing.eyebrow} title={pricing.title} lead={pricing.lead} overlay />

        {/* Мини-панель услуг сверху */}
        <fieldset className="mt-12 lg:mt-16" {...reveal()}>
          <legend className="font-mono text-[0.75rem] uppercase tracking-[0.12em] text-ink-muted">
            {pricing.serviceLabel}
          </legend>
          <div className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-4">
            {pricing.services.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setServiceId(item.id)}
                aria-pressed={service?.id === item.id}
                data-cursor="button"
                className={cn(
                  "cursor-pointer rounded-[16px] border p-4 text-left transition-colors duration-300",
                  service?.id === item.id
                    ? "border-primary bg-primary/[0.04]"
                    : "border-border bg-surface-muted hover:border-border-strong",
                )}
              >
                <span className="block text-[0.9375rem] font-semibold tracking-[-0.01em] text-ink">{item.name}</span>
                <span
                  className={cn(
                    "mt-1 block font-mono text-[0.75rem]",
                    service?.id === item.id ? "text-primary" : "text-ink-secondary",
                  )}
                >
                  от {fmt(item.from)} ₽ · {item.unit}
                </span>
              </button>
            ))}
          </div>
        </fieldset>

        {/* Параметры слева, ориентир по бюджету — справа и всегда на виду */}
        <div className="mt-6 grid gap-8 lg:grid-cols-[3fr_2fr] lg:items-start lg:gap-10" {...reveal()}>
          <div className="grid content-start gap-6">
            {service ? (
              <fieldset className="grid content-start gap-4">
                <div className="flex items-baseline justify-between gap-4">
                  <legend className="font-mono text-[0.75rem] uppercase tracking-[0.12em] text-ink-muted">
                    {pricing.optionsLabel}
                  </legend>
                  <button
                    type="button"
                    onClick={() => resetService(service.id)}
                    data-cursor="button"
                    className="cursor-pointer font-mono text-[0.75rem] text-ink-muted underline underline-offset-2 transition-colors hover:text-ink"
                  >
                    {pricing.resetLabel}
                  </button>
                </div>
                {service.includes ? (
                  <p className="flex items-start gap-2 rounded-[20px] border border-mint-ink/30 bg-mint-ink/[0.06] px-4 py-3 text-[0.875rem] leading-snug text-ink">
                    <span aria-hidden className="mt-1.5 size-1.5 shrink-0 rounded-full bg-mint-ink" />
                    <span>
                      <span className="font-mono text-[0.6875rem] uppercase tracking-[0.12em] text-mint-ink">
                        {pricing.includedPrefix}
                      </span>
                      <br />
                      {service.includes}
                    </span>
                  </p>
                ) : null}
                {service.groups.map((group) => {
                  const key = groupKey(service.id, group);
                  if (group.kind === "slider") {
                    const { n, sum } = sliderCalc(service, group, serviceActive);
                    return (
                      <div key={group.id} className="rounded-[20px] border border-border bg-surface-muted p-5">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <span className="font-mono text-[0.75rem] uppercase tracking-[0.12em] text-ink-muted">
                            {group.label}
                          </span>
                          {n > 0 ? (
                            <span className="text-[0.9875rem] font-semibold text-ink">
                              {n} {plural(n, group.unitNoun)}
                              {sum > 0 ? ` · ${fmt(sum)} ₽` : ""}
                            </span>
                          ) : (
                            <span className="text-[0.9875rem] font-semibold text-ink-muted">0 ₽</span>
                          )}
                        </div>
                        <input
                          type="range"
                          min={group.min}
                          max={group.max}
                          step={1}
                          value={n}
                          onChange={(event) => changeQty(key, group, Number(event.target.value))}
                          aria-label={group.label}
                          aria-valuetext={n > 0 ? `${n} ${plural(n, group.unitNoun)}` : "не выбрано"}
                          className="pricing-range mt-4 w-full"
                        />
                        <div className="mt-1 flex justify-between font-mono text-[0.6875rem] text-ink-muted">
                          <span>0</span>
                          <span>{group.max}</span>
                        </div>
                      </div>
                    );
                  }
                  if (group.kind === "unitChoice") {
                    if (group.revealedWithService && !serviceActive) return null;
                    const qtyGroup = service.groups.find((candidate): candidate is SliderGroup => candidate.kind === "slider");
                    const n = qtyGroup ? qtyOf(qtyGroup) : 0;
                    const units = unitOptionsOf(key, group, n);
                    const sum = units.reduce(
                      (acc, option, index) => acc + (option.price ?? 0) * (index === 0 ? 1 : (group.extraDiscount ?? 1)),
                      0,
                    );
                    const accordionOpen = openAccordions[key] ?? true;
                    return (
                      <div key={group.id} className="rounded-[20px] border border-border bg-surface-muted p-5">
                        <button
                          type="button"
                          aria-expanded={accordionOpen}
                          data-cursor="button"
                          onClick={() => setOpenAccordions((prev) => ({ ...prev, [key]: !(prev[key] ?? true) }))}
                          className="flex w-full cursor-pointer items-center justify-between gap-4 text-left"
                        >
                          <span className="font-mono text-[0.75rem] uppercase tracking-[0.12em] text-ink-muted">
                            {group.label}
                          </span>
                          <span className="flex items-center gap-3">
                            <span className="text-[0.9875rem] font-semibold text-ink">
                              {n > 0 ? `${fmt(sum)} ₽` : "0 ₽"}
                            </span>
                            <ChevronDown
                              aria-hidden
                              className={cn(
                                "size-4 shrink-0 transition-transform duration-300",
                                accordionOpen && "rotate-180",
                              )}
                            />
                          </span>
                        </button>
                        {accordionOpen ? (
                          <div className="mt-3 grid gap-2">
                            {group.hint ? <p className="text-[0.75rem] leading-snug text-ink-muted">{group.hint}</p> : null}
                            {n <= 0 ? (
                              <p className="text-[0.8125rem] text-ink-muted">Сдвиньте ползунок, чтобы настроить процессы.</p>
                            ) : (
                              units.map((unitOption, index) => {
                                const unitOpen = openUnits[key] === index;
                                const unitShort = unitOption.name.split(" — ")[0];
                                return (
                                  <div key={index} className="rounded-[14px] border border-border bg-surface">
                                    <button
                                      type="button"
                                      aria-expanded={unitOpen}
                                      data-cursor="button"
                                      onClick={() =>
                                        setOpenUnits((prev) => ({ ...prev, [key]: prev[key] === index ? null : index }))
                                      }
                                      className="flex w-full cursor-pointer items-center justify-between gap-4 px-4 py-3 text-left text-[0.875rem] font-medium text-ink"
                                    >
                                      <span>
                                        {group.unitLabel} {index + 1}
                                        <span className="ml-2 font-mono text-[0.75rem] text-ink-muted">{unitShort}</span>
                                      </span>
                                      <ChevronDown
                                        aria-hidden
                                        className={cn(
                                          "size-4 shrink-0 text-ink-muted transition-transform duration-300",
                                          unitOpen && "rotate-180",
                                        )}
                                      />
                                    </button>
                                    {unitOpen ? (
                                      <div className="grid gap-2 px-3 pb-3">
                                        {group.options.map((option) => {
                                          const active = (unitChoices[key]?.[index] ?? group.defaultId) === option.id;
                                          return (
                                            <button
                                              key={option.id}
                                              type="button"
                                              aria-pressed={active}
                                              data-cursor="button"
                                              onClick={() => setUnitChoice(key, group, index, option.id)}
                                              className={cn(
                                                "cursor-pointer rounded-[12px] border px-4 py-2.5 text-left text-[0.8125rem] transition-colors duration-300",
                                                active
                                                  ? "border-primary bg-primary/[0.04] text-ink"
                                                  : "border-border bg-surface-muted text-ink-secondary hover:border-border-strong hover:text-ink",
                                              )}
                                            >
                                              {option.name}
                                              <span
                                                className={cn(
                                                  "ml-2 font-mono text-[0.75rem]",
                                                  active ? "text-primary" : "text-ink-muted",
                                                )}
                                              >
                                                {fmt(option.price ?? 0)} ₽
                                              </span>
                                            </button>
                                          );
                                        })}
                                      </div>
                                    ) : null}
                                  </div>
                                );
                              })
                            )}
                          </div>
                        ) : null}
                      </div>
                    );
                  }
                  if (group.revealedWithService && !serviceActive) return null;
                  const isSingle = group.kind === "single";
                  const selected = isSingle
                    ? new Set([singleOf(key, group, serviceActive) ?? ""])
                    : pickedOf(key);
                  const accordionOpen = Boolean(openAccordions[key]);
                  return (
                    <div key={group.id} className="rounded-[20px] border border-border bg-surface-muted p-5">
                      {group.kind === "multi" && group.toggleLabel ? (
                        <button
                          type="button"
                          aria-expanded={accordionOpen}
                          data-cursor="button"
                          onClick={() => setOpenAccordions((prev) => ({ ...prev, [key]: !prev[key] }))}
                          className="flex w-full cursor-pointer items-center justify-between gap-4 text-left font-mono text-[0.75rem] uppercase tracking-[0.12em] text-ink-muted transition-colors hover:text-ink"
                        >
                          {group.toggleLabel}
                          <ChevronDown
                            aria-hidden
                            className={cn("size-4 shrink-0 transition-transform duration-300", accordionOpen && "rotate-180")}
                          />
                        </button>
                      ) : (
                        <span className="font-mono text-[0.75rem] uppercase tracking-[0.12em] text-ink-muted">
                          {group.label}
                        </span>
                      )}
                      {group.kind === "multi" && group.hint ? (
                        <p className="mt-1 text-[0.75rem] leading-snug text-ink-muted">{group.hint}</p>
                      ) : null}
                      {group.kind === "multi" && group.toggleLabel && !accordionOpen ? null : (
                        <div className={cn("grid gap-2", group.kind === "multi" && group.toggleLabel && "mt-3")}>
                          {group.options.map((option) => {
                            const active = selected.has(option.id);
                            return (
                              <button
                                key={option.id}
                                type="button"
                                aria-pressed={active}
                                data-cursor="button"
                                onClick={() => {
                                  if (isSingle) {
                                    pickSingle(key, option.id);
                                    return;
                                  }
                                  const before = selected.size;
                                  togglePicked(key, option.id);
                                  if (group.kind === "multi" && group.syncsWithQty) {
                                    const count = before + (active ? -1 : 1);
                                    if (count >= 2) {
                                      const slider = service.groups.find(
                                        (candidate): candidate is SliderGroup => candidate.kind === "slider",
                                      );
                                      if (slider) {
                                        const sliderKey = groupKey(service.id, slider);
                                        setQuantities((prev) => ({ ...prev, [sliderKey]: Math.max(2, count) }));
                                      }
                                    }
                                  }
                                }}
                                className={cn(
                                  "cursor-pointer rounded-[14px] border px-4 py-2.5 text-left text-[0.875rem] transition-colors duration-300",
                                  active
                                    ? "border-primary bg-primary/[0.04] text-ink"
                                    : "border-border bg-surface text-ink-secondary hover:border-border-strong hover:text-ink",
                                )}
                              >
                                <span className="block">
                                  {option.name}
                                  <span
                                    className={cn("ml-2 font-mono text-[0.75rem]", active ? "text-primary" : "text-ink-muted")}
                                  >
                                    {option.percent
                                      ? `+${option.percent.value}%`
                                      : optionPrice(option) > 0
                                        ? `+${fmt(optionPrice(option))} ₽`
                                        : pricing.includedLabel}
                                  </span>
                                </span>
                                {option.hint ? (
                                  <span className="mt-1 block text-[0.75rem] leading-snug text-ink-muted">
                                    {option.hint}
                                  </span>
                                ) : null}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
                {service.remark ? <p className="text-[0.75rem] leading-snug text-ink-muted">{service.remark}</p> : null}
              </fieldset>
            ) : null}

            {service && service.kind === "subscription" && service.terms && serviceActive ? (
              <fieldset className="grid content-start gap-4">
                <legend className="font-mono text-[0.75rem] uppercase tracking-[0.12em] text-ink-muted">
                  {pricing.termLabel}
                </legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {service.terms.map((item) => {
                    const active = (termId[service.id] ?? service.defaultTermId) === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={active}
                        data-cursor="button"
                        onClick={() => setTermId((prev) => ({ ...prev, [service.id]: item.id }))}
                        className={cn(
                          "cursor-pointer rounded-[14px] border px-4 py-2.5 text-left text-[0.875rem] transition-colors duration-300",
                          active
                            ? "border-primary bg-primary/[0.04] text-ink"
                            : "border-border bg-surface text-ink-secondary hover:border-border-strong hover:text-ink",
                        )}
                      >
                        {item.name}
                        {item.discount > 0 ? (
                          <span className={cn("ml-2 font-mono text-[0.75rem]", active ? "text-primary" : "text-ink-muted")}>
                            −{Math.round(item.discount * 100)}%
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
                {term?.bonus ? (
                  <p className="flex items-start gap-2 rounded-[14px] border border-mint-ink/30 bg-mint-ink/[0.06] px-4 py-2.5 text-[0.8125rem] leading-snug text-ink">
                    <span aria-hidden className="mt-1.5 size-1.5 shrink-0 rounded-full bg-mint-ink" />
                    <span>
                      <span className="font-mono text-[0.6875rem] uppercase tracking-[0.12em] text-mint-ink">
                        {pricing.includedPrefix}
                      </span>{" "}
                      {term.bonus}
                    </span>
                  </p>
                ) : null}
              </fieldset>
            ) : null}

            {service && service.kind === "project" && !pricing.commonHiddenFor.includes(service.id) ? (
              <fieldset className="grid content-start gap-4">
                <legend className="font-mono text-[0.75rem] uppercase tracking-[0.12em] text-ink-muted">
                  {pricing.commonLabel}
                </legend>
                {pricing.commonGroups.map((group) => {
                  const key = groupKey("common", group);
                  // Ползунков в общих параметрах нет — только радио и чекбоксы.
                  if (group.kind !== "single") return null;
                  const selected = new Set([singleOf(key, group, true) ?? ""]);
                  return (
                    <div key={group.id} className="rounded-[20px] border border-border bg-surface-muted p-5">
                      <span className="font-mono text-[0.75rem] uppercase tracking-[0.12em] text-ink-muted">
                        {group.label}
                      </span>
                      <div className="mt-3 grid gap-2">
                        {group.options.map((option) => {
                          const active = selected.has(option.id);
                          return (
                            <button
                              key={option.id}
                              type="button"
                              aria-pressed={active}
                              data-cursor="button"
                              onClick={() => pickSingle(key, option.id)}
                              className={cn(
                                "cursor-pointer rounded-[14px] border px-4 py-2.5 text-left text-[0.875rem] transition-colors duration-300",
                                active
                                  ? "border-primary bg-primary/[0.04] text-ink"
                                  : "border-border bg-surface text-ink-secondary hover:border-border-strong hover:text-ink",
                              )}
                            >
                              <span className="block">
                                {option.name}
                                <span
                                  className={cn("ml-2 font-mono text-[0.75rem]", active ? "text-primary" : "text-ink-muted")}
                                >
                                  {option.percent
                                    ? `+${option.percent.value}%`
                                    : optionPrice(option) > 0
                                      ? `+${fmt(optionPrice(option))} ₽`
                                      : pricing.includedLabel}
                                </span>
                              </span>
                              {option.hint ? (
                                <span className="mt-1 block text-[0.75rem] leading-snug text-ink-muted">
                                  {option.hint}
                                </span>
                              ) : null}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </fieldset>
            ) : null}

            <div className="rounded-[20px] border border-border bg-surface-muted p-5">
              <p className="font-mono text-[0.75rem] uppercase tracking-[0.12em] text-ink-muted">
                {pricing.includedBlock.title}
              </p>
              <ul className="mt-3 grid gap-2.5">
                {pricing.includedBlock.items.map((item) => (
                  <li key={item.title} className="grid gap-0.5 border-b border-border pb-2.5 last:border-none last:pb-0">
                    <span className="text-[0.875rem] font-semibold text-ink">{item.title}</span>
                    <span className="text-[0.8125rem] leading-snug text-ink-muted">{item.text}</span>
                  </li>
                ))}
              </ul>
            </div>

            <p className="text-[0.75rem] leading-snug text-ink-muted">{pricing.approxNote}</p>

            <Button href={`/${locale}#contact`} variant="secondary" onClick={clearConfig} className="w-full justify-center">
              {pricing.multiServicesCta}
            </Button>
          </div>

          <div className="lg:sticky lg:top-24">
            <div className="relative isolate flex flex-col gap-5 overflow-hidden rounded-[28px] bg-night p-6 text-white sm:p-8">
              <PointerGlow variant="night" />
              <div>
                <p className="font-mono text-[0.75rem] uppercase tracking-[0.12em] text-white/55">{pricing.resultLabel}</p>
                {isSubscription ? (
                  <p
                    aria-live="polite"
                    className="mt-3 text-[clamp(2rem,1.3rem+2.4vw,3.25rem)] font-bold leading-none tracking-[-0.04em]"
                  >
                    {isEmpty
                      ? "0 ₽"
                      : `${fmt(Math.round(breakdown.total / (term?.months ?? 1)))} ₽${pricing.perMonthSuffix}`}
                  </p>
                ) : (
                  <p
                    aria-live="polite"
                    className="mt-3 text-[clamp(2rem,1.3rem+2.4vw,3.25rem)] font-bold leading-none tracking-[-0.04em]"
                  >
                    {isEmpty ? "0 ₽" : `${fmt(budgetMin)} – ${fmt(budgetMax)} ₽`}
                  </p>
                )}
                {isEmpty ? (
                  <p className="mt-3 text-[0.875rem] leading-snug text-white/70">{pricing.emptyTotalLabel}</p>
                ) : isSubscription && term && subscriptionDetails ? (
                  <p className="mt-3 text-[0.875rem] leading-snug text-white/70">
                    {fmt(subscriptionDetails.total)} ₽ · {term.name.toLowerCase()}
                    {subscriptionDetails.savings > 0
                      ? ` · ${pricing.savingsLabel} ${fmt(subscriptionDetails.savings)} ₽`
                      : ""}
                  </p>
                ) : weeksLabel ? (
                  <p className="mt-3 text-[0.875rem] leading-snug text-white/70">
                    {pricing.durationLabel}: {weeksLabel}
                  </p>
                ) : null}
              </div>
              {isEmpty ? (
                <p className="text-[0.8125rem] leading-snug text-white/70">{pricing.emptyDefaultsLabel}</p>
              ) : (
                <ul aria-live="polite" className="grid gap-1.5 font-mono text-[0.75rem] text-white/60">
                  {breakdown.lines.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              )}
              {freeSla ? (
                <p className="flex items-start gap-2 rounded-[14px] border border-mint-ink/30 bg-mint-ink/10 px-4 py-3 text-[0.8125rem] leading-snug text-white">
                  <span aria-hidden className="mt-1.5 size-1.5 shrink-0 rounded-full bg-mint-ink" />
                  <span>
                    <span className="font-mono text-[0.6875rem] uppercase tracking-[0.12em] text-mint-ink">
                      {pricing.giftLabel}
                    </span>{" "}
                    {freeSla.months} {plural(freeSla.months, pricing.monthNoun)} SLA бесплатно ({freeSla.text}),{" "}
                    {pricing.giftTail}.
                  </span>
                </p>
              ) : null}
              <div className="grid gap-3">
                {isEmpty ? (
                  <Button
                    href={`/${locale}#contact`}
                    variant="inverse"
                    onClick={clearConfig}
                    className="w-full justify-center"
                  >
                    {pricing.auditCta}
                  </Button>
                ) : (
                  <>
                    <Button
                      href={`/${locale}#contact`}
                      variant="inverse"
                      onClick={saveConfig}
                      className="w-full justify-center"
                    >
                      {pricing.cta}
                    </Button>
                    <Button
                      href={`/${locale}#contact`}
                      variant="outline-dark"
                      onClick={clearConfig}
                      className="w-full justify-center"
                    >
                      {pricing.fallbackCta}
                    </Button>
                  </>
                )}
              </div>
              <p className="text-[0.75rem] leading-snug text-white/40">{pricing.disclaimer}</p>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
