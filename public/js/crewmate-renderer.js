// Shared Among Us Crewmate Canvas Palette & Hat & Costume Renderer
// Supports all 10 classic colors + authentic visors + overlay hats & costumes

const CREWMATE_PALETTES = {
  red:    { name: 'Red',    main: [197, 17, 17],   shadow: [122, 8, 8] },
  blue:   { name: 'Blue',   main: [19, 46, 209],   shadow: [9, 21, 142] },
  green:  { name: 'Green',  main: [17, 127, 45],   shadow: [10, 77, 27] },
  yellow: { name: 'Yellow', main: [245, 234, 66],  shadow: [194, 136, 17] },
  pink:   { name: 'Pink',   main: [237, 84, 186],  shadow: [171, 43, 115] },
  cyan:   { name: 'Cyan',   main: [56, 254, 220],  shadow: [36, 169, 191] },
  orange: { name: 'Orange', main: [240, 125, 13],  shadow: [180, 62, 21] },
  purple: { name: 'Purple', main: [107, 47, 187],  shadow: [59, 23, 119] },
  black:  { name: 'Black',  main: [63, 71, 78],    shadow: [30, 31, 38] },
  white:  { name: 'White',  main: [214, 224, 240], shadow: [131, 148, 179] }
};

// Default authentic hats mapped to colors for distinct identities
const DEFAULT_HATS = {
  detective: '/assets/amongus/Among Us/PNGs/Playable Characters/Player (Base, Old Version)/Player - Among Us/Hats/hats0035.png', // Wide Fedora
  red: '/assets/amongus/Among Us/PNGs/Playable Characters/Player (Base, Old Version)/Player - Among Us/Hats/hats0003.png', // Top Hat
  blue: '/assets/amongus/Among Us/PNGs/Playable Characters/Player (Base, Old Version)/Player - Among Us/Hats/hats0021.png', // Captain Hat
  green: '/assets/amongus/Among Us/PNGs/Playable Characters/Player (Base, Old Version)/Player - Among Us/Hats/hats0007.png', // Military Cap
  yellow: '/assets/amongus/Among Us/PNGs/Playable Characters/Player (Base, Old Version)/Player - Among Us/Hats/hats0005.png', // Viking
  pink: '/assets/amongus/Among Us/PNGs/Playable Characters/Player (Base, Old Version)/Player - Among Us/Hats/hats0014.png', // Flower Pot
  cyan: '/assets/amongus/Among Us/PNGs/Playable Characters/Player (Base, Old Version)/Player - Among Us/Hats/hats0035.png', // Wide Fedora
  orange: '/assets/amongus/Among Us/PNGs/Playable Characters/Player (Base, Old Version)/Player - Among Us/Hats/hats0009.png', // Security Cap
  purple: '/assets/amongus/Among Us/PNGs/Playable Characters/Player (Base, Old Version)/Player - Among Us/Hats/hats0018.png', // Doctor Head Mirror
  black: '/assets/amongus/Among Us/PNGs/Playable Characters/Player (Base, Old Version)/Player - Among Us/Hats/hats0060.png', // Cat Ears
  white: '/assets/amongus/Among Us/PNGs/Playable Characters/Player (Base, Old Version)/Player - Among Us/Hats/hats0044.png'  // Red Beanie
};

// Authentic costumes mapped to character roles
const DEFAULT_COSTUMES = {
  detective: '/assets/costumes/archaeologist.png',
  red: '/assets/costumes/white_suit.png',
  blue: '/assets/costumes/captain.png',
  green: '/assets/costumes/military.png',
  yellow: '/assets/costumes/wall_guard.png',
  pink: '/assets/costumes/ccc_worker.png',
  cyan: '/assets/costumes/police.png',
  orange: '/assets/costumes/security_guard.png',
  purple: '/assets/costumes/doctor.png',
  black: '/assets/costumes/wall_guard.png',
  white: '/assets/costumes/white_suit.png'
};

let cachedBaseImage = null;
const cachedHatImages = {};
const cachedCostumeImages = {};

function loadBaseCrewmateImage() {
  return new Promise((resolve, reject) => {
    if (cachedBaseImage) return resolve(cachedBaseImage);
    const img = new Image();
    img.src = '/assets/amongus/Among Us/PNGs/Playable Characters/Player (Base, New Version)/Base/idle.png';
    img.onload = () => {
      cachedBaseImage = img;
      resolve(img);
    };
    img.onerror = reject;
  });
}

function loadHatImage(hatUrl) {
  return new Promise((resolve) => {
    if (!hatUrl) return resolve(null);
    if (cachedHatImages[hatUrl]) return resolve(cachedHatImages[hatUrl]);
    const img = new Image();
    img.src = hatUrl;
    img.onload = () => {
      cachedHatImages[hatUrl] = img;
      resolve(img);
    };
    img.onerror = () => resolve(null);
  });
}

function loadCostumeImage(costumeUrl) {
  return new Promise((resolve) => {
    if (!costumeUrl) return resolve(null);
    if (cachedCostumeImages[costumeUrl]) return resolve(cachedCostumeImages[costumeUrl]);
    const img = new Image();
    img.src = costumeUrl;
    img.onload = () => {
      cachedCostumeImages[costumeUrl] = img;
      resolve(img);
    };
    img.onerror = () => resolve(null);
  });
}

/**
 * Draws an authentic Among Us crewmate with custom palette, hat, and costume
 */
function drawColoredCrewmate(canvas, colorId, withHat = false, customHat = null, customCostume = null) {
  const palette = CREWMATE_PALETTES[colorId] || CREWMATE_PALETTES.red;
  const hatUrl = customHat || (withHat ? DEFAULT_HATS[colorId] : null);
  const costumeUrl = customCostume || (withHat ? DEFAULT_COSTUMES[colorId] : null);

  Promise.all([
    loadBaseCrewmateImage(),
    loadHatImage(hatUrl),
    loadCostumeImage(costumeUrl)
  ]).then(([baseImg, hatImg, costumeImg]) => {
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;

    // Process crewmate body palette replacement on temp canvas
    const offscreen = document.createElement('canvas');
    offscreen.width = baseImg.naturalWidth || baseImg.width;
    offscreen.height = baseImg.naturalHeight || baseImg.height;
    const offCtx = offscreen.getContext('2d');
    offCtx.drawImage(baseImg, 0, 0);

    const imgData = offCtx.getImageData(0, 0, offscreen.width, offscreen.height);
    const data = imgData.data;

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const a = data[i + 3];

      if (a === 0) continue;

      // 1. Visor detection: green dominant channel
      if (g > r * 1.1 && g > b * 1.1 && g > 25) {
        if (g > 200) {
          data[i] = 142;
          data[i + 1] = 237;
          data[i + 2] = 255;
        } else if (g > 85) {
          data[i] = 113;
          data[i + 1] = 213;
          data[i + 2] = 238;
        } else {
          data[i] = 71;
          data[i + 1] = 145;
          data[i + 2] = 171;
        }
      }
      // 2. Main Body detection: red dominant channel
      else if (r > g * 1.3 && r > b * 1.3 && r > 40) {
        if (r > 130) {
          data[i] = palette.main[0];
          data[i + 1] = palette.main[1];
          data[i + 2] = palette.main[2];
        } else {
          data[i] = palette.shadow[0];
          data[i + 1] = palette.shadow[1];
          data[i + 2] = palette.shadow[2];
        }
      }
      // 3. Body Shadow detection: blue dominant channel
      else if (b > r * 1.3 && b > g * 1.3 && b > 40) {
        data[i] = palette.shadow[0];
        data[i + 1] = palette.shadow[1];
        data[i + 2] = palette.shadow[2];
      }
    }

    offCtx.putImageData(imgData, 0, 0);

    ctx.clearRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = false;

    // Consistent body scale & bottom grounding for all crewmates
    const bodyScale = Math.min((w - 20) / offscreen.width, (h * 0.70) / offscreen.height);
    const drawW = offscreen.width * bodyScale;
    const drawH = offscreen.height * bodyScale;
    const drawX = (w - drawW) / 2;
    const drawY = h - drawH - 5; // Anchored at bottom ground

    // Draw crewmate body
    ctx.drawImage(offscreen, drawX, drawY, drawW, drawH);

    // Overlay Costume
    if (costumeImg) {
      const cW = drawW * 0.96;
      const cH = costumeImg.naturalHeight * (cW / costumeImg.naturalWidth);
      const cX = drawX + (drawW - cW) / 2;
      const cY = drawY + drawH - cH - 3;
      ctx.drawImage(costumeImg, cX, cY, cW, cH);
    }

    // Overlay Hat
    if (hatImg) {
      const hatRatio = hatImg.naturalWidth > 90 ? 1.05 : 0.85;
      const hatW = drawW * hatRatio;
      const hatH = hatImg.naturalHeight * (hatW / hatImg.naturalWidth);
      const hatX = drawX + (drawW - hatW) / 2 + (drawW * 0.05);
      const hatY = drawY - (hatH * 0.48);
      ctx.drawImage(hatImg, hatX, hatY, hatW, hatH);
    }
  }).catch(err => {
    console.error('Failed to render crewmate:', err);
  });
}

function initCrewmateCanvases() {
  document.querySelectorAll('.crewmate-canvas').forEach(canvas => {
    const colorId = canvas.getAttribute('data-color');
    const withHat = canvas.getAttribute('data-hat') === 'true';
    if (colorId) {
      drawColoredCrewmate(canvas, colorId, withHat);
    }
  });
}

window.drawColoredCrewmate = drawColoredCrewmate;
window.initCrewmateCanvases = initCrewmateCanvases;

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initCrewmateCanvases);
} else {
  initCrewmateCanvases();
}
