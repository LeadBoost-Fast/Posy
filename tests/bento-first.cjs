// «Палитра» стоит у всех по умолчанию. Проверки Bento подключают этот файл первой строкой:
// в каждом новом окне браузера уже выбран Bento, как если бы человек нажал его в «Оформлении».
const { chromium } = require("playwright"), launch = chromium.launch.bind(chromium);
chromium.launch = async (...a) => {
  const br = await launch(...a), make = br.newContext.bind(br);
  br.newContext = async (...o) => {
    const ctx = await make(...o);
    await ctx.addInitScript(() => { try { if (!localStorage.getItem("th")) localStorage.setItem("th", '{"v5":"b2"}'); } catch (e) { /* пустая страница без хранилища */ } });
    return ctx;
  };
  return br;
};
