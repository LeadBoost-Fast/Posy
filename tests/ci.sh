#!/bin/bash
# Запуск проверок по именам, каждая на своих чистых эмуляторах: bash tests/ci.sh flow shops
# Так же их запускает .github/workflows/check-flows.yml. Если одна упала, остальные всё равно идут; в конце итог и код выхода 1.
cd "$(dirname "$0")/.." || exit 1
ALL=firestore,auth,storage,functions
emu() { npx --prefix tests firebase emulators:exec --only "$1" --project mirflowersbase "$2"; }
seeded() { emu "$ALL" "node tests/seed.cjs && node tests/$1"; }
check() {
  case "$1" in
    client)    node tests/client-pages.cjs ;;                   # страницы для клиентов (эмуляторы не нужны)
    flow)      seeded audit-flow.cjs ;;                         # заказ → сборка → приёмка → оплата → выдача
    click)     CLICK_MAX=20 seeded "audit-click.cjs operator" ;; # каждая кнопка у оператора
    shops)     seeded shops.cjs ;;                              # магазины не видят друг друга
    functions) emu "$ALL" "node tests/functions.cjs" ;;         # серверные функции в нескольких магазинах
    chats)     emu "$ALL" "node tests/functions-chats.cjs" ;;   # чаты и сообщения клиентам
    no-server) emu firestore,auth "node tests/seed.cjs && node tests/no-server.cjs" ;; # оплата Firebase выключена
    plans)     seeded plans.cjs ;;                              # свой магазин и тарифы
    first)     emu firestore,auth "node tests/seed.cjs && node tests/first-order.cjs" ;; # первые шаги, заявка с витрины, сигнал об оплате
    loading)   seeded loading.cjs ;;                            # заготовки вместо ложных нулей
    palitra)   seeded palitra.cjs ;;                            # дизайн «Палитра»
    quota)     emu firestore,auth "node tests/seed.cjs && node tests/quota.cjs" ;; # расход бесплатного лимита базы
    work)      seeded work.cjs ;;                               # рабочие экраны сотрудников
    holiday)   seeded holiday.cjs ;;                            # режим праздника
    boot)      seeded boot.cjs ;;                               # заставка и переходы
    desk)      seeded desk-motion.cjs ;;                        # ноутбук
    speed)     seeded speed.cjs ;;                              # скорость: переходы, длинные списки, нажатия
    site-*)    SITE_PART="${1#site-}/5" emu "$ALL" "node tests/site.cjs" | tee "site-${1#site-}.log"
               [ "${PIPESTATUS[0]}" = 0 ] && ! grep -qE "^(FAIL |CRASH)" "site-${1#site-}.log" ;; # сайт целиком, часть N из 5
    *) echo "нет такой проверки: $1"; return 2 ;;
  esac
}
[ $# -gt 0 ] || { echo "какие проверки запустить? имена в tests/ci.sh"; exit 2; }
bad=""; sum=""
for c in "$@"; do
  t=$SECONDS; log=$(mktemp)
  [ -n "$GITHUB_ACTIONS" ] && echo "::group::$c"
  check "$c" 2>&1 | tee "$log"; r=${PIPESTATUS[0]}
  [ -n "$GITHUB_ACTIONS" ] && echo "::endgroup::"
  if [ "$r" = 0 ]; then sum+="OK    $c, $((SECONDS - t)) с"$'\n'; else
    bad+=" $c"; sum+="УПАЛА $c, $((SECONDS - t)) с"$'\n'"$(grep -aE "^([0-9:]+ )?(FAIL|CRASH)|^страница перезагружена|ПЕРВАЯ ОШИБКА" "$log" | cut -c1-400 | sed 's/^/      /')"$'\n'; fi
  rm -f "$log"
done
echo; echo "Итог:"; printf '%s' "$sum"
[ -z "$bad" ] || { [ -n "$GITHUB_ACTIONS" ] && echo "::error::Не прошли проверки:$bad"; exit 1; }
