/*
 * Hình minh họa sáu phần quà, vẽ bằng SVG nên nét ở mọi cỡ màn chiếu.
 * Muốn dùng ảnh chụp thật: chép ảnh vào assets/ rồi điền đường dẫn vào PHOTOS, ví dụ
 *   mouse: 'assets/chuot.jpg'
 */
(function (root) {
  'use strict';

  const PHOTOS = {
    massage: 'assets/massage.png',
    bottle: 'assets/bottle.webp',
    mouse: 'assets/mouse.webp',
    earbuds: 'assets/earbuds.webp',
    kettle: 'assets/kettle.webp',
    powerbank: 'assets/powerbank.webp',
  };

  const ART = {
    massage: `
      <path d="M44 62c-18 22-22 58-10 82 6 12 24 12 30 0l8-20c10-14 46-14 56 0l8 20c6 12 24 12 30 0 12-24 8-60-10-82-22-28-90-28-112 0z" fill="#1f6b52"/>
      <path d="M56 66c20-20 68-20 88 0 8 8 13 20 15 32-30-22-88-22-118 0 2-12 7-24 15-32z" fill="#2f8f6d"/>
      <g fill="#ffb35c"><circle cx="72" cy="86" r="10"/><circle cx="100" cy="79" r="10"/><circle cx="128" cy="86" r="10"/></g>
      <g fill="#ffe0b0"><circle cx="69" cy="83" r="3.5"/><circle cx="97" cy="76" r="3.5"/><circle cx="125" cy="83" r="3.5"/></g>
      <g fill="none" stroke="#123f31" stroke-width="7" stroke-linecap="round"><path d="M49 152v20M151 152v20"/></g>
      <rect x="40" y="168" width="18" height="12" rx="4" fill="#123f31"/><rect x="142" y="168" width="18" height="12" rx="4" fill="#123f31"/>
      <g fill="none" stroke="#ef7d3c" stroke-width="5" stroke-linecap="round"><path d="M82 34c-6-7 6-11 0-18M100 30c-6-7 6-11 0-18M118 34c-6-7 6-11 0-18"/></g>`,
    bottle: `
      <path d="M76 40c0-34 48-34 48 0" fill="none" stroke="#20242e" stroke-width="8"/>
      <rect x="72" y="36" width="56" height="24" rx="6" fill="#20242e"/>
      <path d="M78 60h44v8c10 4 14 10 14 20v84c0 8-6 14-14 14H78c-8 0-14-6-14-14V88c0-10 4-16 14-20z" fill="#e3ddd2"/>
      <path d="M122 60v8c10 4 14 10 14 20v84c0 8-6 14-14 14h-8c8 0 10-6 10-14V88c0-10-4-16-12-20v-8z" fill="#c7bfb0"/>
      <g fill="none" stroke="#a88672" stroke-width="3" stroke-linecap="round"><path d="M90 172c0-28 14-30 6-62M94 148c-10-2-14-8-14-16 10 2 14 8 14 16zM97 134c8-2 13-8 13-16-9 2-13 8-13 16z"/><circle cx="95" cy="102" r="7"/></g>
      <path d="M74 92v70" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".75"/>`,
    mouse: `
      <path d="M100 22c34 0 50 26 50 62 0 52-10 96-50 96s-50-44-50-96c0-36 16-62 50-62z" fill="#1b1f29"/>
      <path d="M96 23c-30 2-43 27-43 59l43 8zM104 23c30 2 43 27 43 59l-43 8z" fill="#2d3341"/>
      <rect x="92" y="42" width="16" height="34" rx="8" fill="#0b0d13"/><rect x="96" y="48" width="8" height="22" rx="4" fill="#52d4f5"/>
      <path d="M52 92c-3 12-2 26 0 36M148 92c3 12 2 26 0 36" stroke="#52d4f5" stroke-width="4" stroke-linecap="round" fill="none"/>
      <path d="M84 146c4-16 14-26 32-32-6 8-8 16-4 26-8-3-18-2-28 6z" fill="#8b97b3"/>
      <path d="M66 62c4-14 11-22 20-26" stroke="#6b7690" stroke-width="4" stroke-linecap="round" fill="none"/>`,
    earbuds: `
      <g fill="#20242e"><path d="M58 24c18 0 28 12 28 26s-10 20-18 20l-3 34c-1 10-15 10-16 0l-5-44c-2-20 2-36 14-36z"/><path d="M142 24c-18 0-28 12-28 26s10 20 18 20l3 34c1 10 15 10 16 0l5-44c2-20-2-36-14-36z"/></g>
      <g fill="#6d7894"><ellipse cx="80" cy="50" rx="8" ry="12"/><ellipse cx="120" cy="50" rx="8" ry="12"/></g>
      <path d="M56 40v44M144 40v44" stroke="#8b97b3" stroke-width="4" stroke-linecap="round"/>
      <rect x="36" y="112" width="128" height="70" rx="30" fill="#2d3341"/>
      <path d="M36 140v-2c0-16 13-26 30-26h68c17 0 30 10 30 26v2z" fill="#3e465a"/>
      <path d="M38 140h124" stroke="#11141c" stroke-width="3"/><circle cx="100" cy="158" r="5" fill="#52d4f5"/>
      <path d="M60 122h44" stroke="#8b97b3" stroke-width="4" stroke-linecap="round"/>`,
    kettle: `
      <path d="M134 62h20c14 0 20 8 20 20v50c0 16-10 26-28 26h-8v-14h6c10 0 14-6 14-14V86c0-6-3-9-9-9h-13z" fill="#171a22"/>
      <path d="M50 58 26 44l18 40z" fill="#171a22"/>
      <path d="M52 50h84l8 118H42z" fill="#27476b"/><path d="M52 50h84l3 40H49z" fill="#171a22"/>
      <path d="M118 90h21l5 78h-24z" fill="#1a3350"/>
      <path d="M48 50c4-12 20-18 46-18s42 6 46 18z" fill="#343a49"/><rect x="82" y="22" width="24" height="12" rx="6" fill="#171a22"/>
      <rect x="34" y="168" width="118" height="14" rx="7" fill="#171a22"/>
      <path d="M62 100l-4 56" stroke="#7fa6cf" stroke-width="5" stroke-linecap="round"/><circle cx="94" cy="72" r="6" fill="#52d4f5"/>`,
    powerbank: `
      <path d="M128 60c40-26 54 6 40 32s-20 40-2 58" fill="none" stroke="#5b6785" stroke-width="7" stroke-linecap="round"/>
      <rect x="156" y="146" width="20" height="22" rx="4" fill="#8b97b3"/><rect x="161" y="168" width="10" height="10" fill="#cfd6e6"/>
      <rect x="44" y="24" width="92" height="156" rx="18" fill="#232936"/><rect x="52" y="32" width="76" height="140" rx="12" fill="#323a4b"/>
      <path d="M96 62 72 104h16l-6 34 28-44H92z" fill="#4fdc8d"/>
      <g fill="#52d4f5"><circle cx="72" cy="156" r="4"/><circle cx="84" cy="156" r="4"/><circle cx="96" cy="156" r="4"/><circle cx="108" cy="156" r="4" opacity=".35"/></g>
      <path d="M60 46h28" stroke="#6b7690" stroke-width="4" stroke-linecap="round"/>`,
  };

  root.TYL = Object.assign(root.TYL || {}, {
    giftArt(id) {
      if (PHOTOS[id]) return `<img class="gift-art" src="${PHOTOS[id]}" alt="">`;
      return `<svg class="gift-art" viewBox="0 0 200 200" aria-hidden="true">${ART[id]}</svg>`;
    },
  });
})(self);
