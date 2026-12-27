# Фоны сайта (assets/fon)

Шесть фонов, у каждого светлый (`-l`) и тёмный (`-d`) вид. Одна и та же картинка стоит на заставке, на входе и внутри сайта. Список, названия и цвета надписей: `FON` в начале `src/index.template.html`. Там же `fonGet` (какой фон сейчас) и `fonApply` (отдаёт его стилям переменной `--fon`).

Фон общий для обоих дизайнов: Bento рисует его в `assets/bento3/bento3.css` (`body:before`), «Палитра» — в `#palbg`.

Кнопки тоже в цвет фона: пятый цвет в `FON`, переменная `--fbt`, белая надпись на нём читается (не ниже 5:1, проверяет `tests/boot.cjs`). Для своего фото оттенок считает `fonTone` в `src/app.js`, хранится в `fonpc`.

Файлы каждого вида: `<ключ>-l.webp` 2560×1600 для монитора, `<ключ>-l-m.webp` 1080×2160 для телефона, `<ключ>-l-s.webp` 300×200 для кнопки в настройках.

Выбор человека хранится на устройстве: `th` = `{v5, bg, br, fz, anim}` (`v5` — дизайн: пусто — Bento, `pal` — «Палитра»), своё фото в `fonph`. Регистрация и приветствие всегда светлые (`--fonl`).

Все снимки с Unsplash, лицензия https://unsplash.com/license: можно бесплатно использовать на коммерческом сайте и изменять, указывать автора не обязательно.

| Файл | Снимок |
|---|---|
| pion-l | https://images.unsplash.com/photo-1640901646021-74984db23c54 |
| pion-d | https://images.unsplash.com/photo-1780580826043-b58d42386891 |
| roza-l | https://images.unsplash.com/photo-1524835391568-32c8f7016d73 |
| roza-d | https://images.unsplash.com/photo-1494972308805-463bc619d34e |
| ranun-l | https://images.unsplash.com/photo-1767552659473-9a541393de94 |
| ranun-d | https://images.unsplash.com/photo-1746827657286-bac5a1c8e74a |
| gort-l | https://images.unsplash.com/photo-1622991737000-4efada97d2bd |
| gort-d | https://images.unsplash.com/photo-1621518856558-9b2ce2d0660d |
| evka-l | https://images.unsplash.com/photo-1611255550543-b5ecb01dfddc |
| evka-d | https://images.unsplash.com/photo-1541437748616-60715173b70e |
| tulp-l | https://images.unsplash.com/photo-1525898939552-346875c89d92 |
| tulp-d | https://images.unsplash.com/photo-1616359158652-3eb26bf386f8 |

`assets/client/petals.webp` (витрина и статус заказа) сделан из того же снимка, что `pion-l`, без цвета: его окрашивает цвет магазина.
