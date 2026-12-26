// Основной дизайн — Bento. Проверка «Палитры» подключает этот файл первой строкой:
// в каждом новом окне браузера «Палитра» уже выбрана, как если бы человек нажал её в «Настройки → Вид».
const { chromium } = require("playwright"), launch = chromium.launch.bind(chromium);
chromium.launch = async (...a) => {
  const br = await launch(...a), make = br.newContext.bind(br);
  br.newContext = async (...o) => {
    const ctx = await make(...o);
    await ctx.addInitScript(() => { try { if (!localStorage.getItem("th")) localStorage.setItem("th", '{"v5":"pal"}'); } catch (e) { /* пустая страница без хранилища */ } });
    return ctx;
  };
  return br;
};
