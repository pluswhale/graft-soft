import type { Dictionary } from "@/content/types";
import { reveal } from "@/lib/motion";
import { Container } from "@/components/ui/Container";
import { MarkerLine } from "@/components/ui/MarkerLine";
import { FaqCard } from "@/components/ui/FaqCard";

/**
 * FAQ «Что вы, возможно, хотите спросить» (step 18) — сетка карточек,
 * в каждой карточке вопрос оформлен как кнопка: по нажатию раскрывается
 * подробное описание. Механика раскрытия — по наработке variant #3
 * (FaqAccordion), внешний вид карточек — по скриншоту «текущий вид» (variant #4).
 *
 * Раскладка карточек: на десктопе две независимые flex-колонки
 * (`items-start`), поэтому раскрытие вопроса не меняет высоту соседней
 * карточки; на мобильных — одна колонка с естественным порядком 01→08
 * (достигается `display: contents` у списков + `order` у карточек).
 *
 * Плашка «09 — ВОПРОСЫ» привязана к первому слову заголовка
 * (span с `position: relative`), поэтому на любой ширине экрана и в любой
 * локали она движется строго вместе с началом заголовка — с теми же
 * относительными отступами и наклоном, что у плашек 07 и 08 (OverlayLabel).
 */
export function FaqSection({ faq }: { faq: Dictionary["faq"] }) {
  const [firstWord, ...restWords] = faq.title.split(" ");
  const columns = [0, 1];

  return (
    <section id="faq" aria-labelledby="faq-title" className="section-space">
      <Container>
        <div className="mx-auto max-w-3xl text-center" {...reveal()}>
          <h2 id="faq-title" className="text-heading font-semibold">
            <span className="relative inline-block align-top">
              <span aria-hidden className="faq-label select-none font-mono font-semibold uppercase leading-[1.05] tracking-[-0.02em]">
                <MarkerLine id="faq" />
                {/* The gradient lives on the inner span so the marker line stays behind the glyphs. */}
                <span className="relative z-[1] bg-[linear-gradient(100deg,var(--color-primary)_0%,var(--color-mint)_100%)] bg-clip-text text-transparent">
                  {faq.eyebrow}
                </span>
              </span>
              {firstWord}
            </span>
            {restWords.length > 0 ? ` ${restWords.join(" ")}` : ""}
          </h2>
        </div>

        <div className="mt-14 flex flex-col gap-4 md:grid md:grid-cols-2 md:items-start md:gap-4" {...reveal(120)}>
          {columns.map((column) => (
            <ul key={column} className="contents md:flex md:flex-col md:gap-4">
              {faq.items
                .map((item, index) => ({ item, index }))
                .filter(({ index }) => index % 2 === column)
                .map(({ item, index }) => (
                  <FaqCard
                    key={item.question}
                    question={item.question}
                    answer={item.answer}
                    index={index}
                    // На мобильных списки прозрачны (display: contents), и единый
                    // flex-поток сортируется по `order` — порядок остаётся 01→08.
                    style={{ order: index }}
                  />
                ))}
            </ul>
          ))}
        </div>
      </Container>
    </section>
  );
}
