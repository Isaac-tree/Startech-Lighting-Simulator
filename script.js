
function tab(event, id) {
  document.querySelectorAll(".tabcontent").forEach(t => {
    t.style.display = t.id === id ? "block" : "none";
  });
}

// The HTML loads this file in <head>, so wait for the page first
document.addEventListener("DOMContentLoaded", () => {
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];

  const faders = $$(".fader");
  const flashButtons = $$(".faderButton");
  const fixtureButtons = [$("#fixture"), $("#fixtureSelected")];
  const [colourFx, intensityFx, movementFx] = $$("#lx select");
  const speeds = $$("#lx #speed");
  const picker = $("#colpicker");
  const strobe = $("#sstrobe");

  const defaults = () => ({
    level: 0, colour: "#ffffff", strobe: 0,
    colourFx: "null", intensityFx: "null", movementFx: "null",
    colourSpeed: 50, intensitySpeed: 50, movementSpeed: 50
  });

  const fixtures = [$$(".visualiser #mover"), $$(".visualiser #elipsoidal")].map((lamps, i) => {
    // Remove the CSS animation classes, JavaScript does the animating now
    lamps.forEach(l => {
      l.dataset.base = parseFloat(l.style.rotate) || 0;
      l.className = "";
    });
    return {
      lamps,
      moves: i === 0, // only the moving heads can move
      selected: fixtureButtons[i].id === "fixtureSelected",
      phase: { colour: 0, intensity: 0, movement: 0 },
      ...defaults()
    };
  });

  const selected = () => fixtures.filter(f => f.selected);

  // Make the faders, buttons and menus match the fixtures
  function refresh() {
    fixtures.forEach((f, i) => {
      faders[i].value = f.level;
      flashButtons[i].className = f.level > 0 ? "faderButtonOn" : "faderButton";
      fixtureButtons[i].id = f.selected ? "fixtureSelected" : "fixture";
    });

    const f = selected()[0];
    if (!f) return;
    picker.value = f.colour;
    strobe.value = f.strobe;
    colourFx.value = f.colourFx;
    intensityFx.value = f.intensityFx;
    movementFx.value = f.movementFx;
    [f.colourSpeed, f.intensitySpeed, f.movementSpeed].forEach((v, i) => {
      if (speeds[i]) speeds[i].value = v;
    });
  }

  // Faders and channel buttons
  faders.forEach((fader, i) => {
    fader.addEventListener("input", () => {
      fixtures[i].level = Number(fader.value);
      refresh();
    });
    flashButtons[i].addEventListener("click", () => {
      fixtures[i].level = fixtures[i].level > 0 ? 0 : 100;
      refresh();
    });
  });

  // Select or deselect fixtures
  fixtureButtons.forEach((button, i) => {
    button.addEventListener("click", () => {
      fixtures[i].selected = !fixtures[i].selected;
      refresh();
    });
  });

  // Controls change every selected fixture
  function control(element, property, isNumber) {
    if (!element) return;
    element.addEventListener("input", () => {
      const value = isNumber ? Number(element.value) : element.value;
      selected().forEach(f => (f[property] = value));
    });
  }
  control(picker, "colour");
  control(strobe, "strobe", true);
  control(colourFx, "colourFx");
  control(intensityFx, "intensityFx");
  control(movementFx, "movementFx");
  control(speeds[0], "colourSpeed", true);
  control(speeds[1], "intensitySpeed", true);
  control(speeds[2], "movementSpeed", true);

  // Clear resets everything
  $("#clear").addEventListener("click", () => {
    fixtures.forEach(f => Object.assign(f, defaults()));
    refresh();
  });

  // Cues: Record and "+ Create" both save the current look
  let cueCount = 0;
  function recordCue() {
    const look = fixtures.map(f => {
      const copy = {};
      Object.keys(defaults()).forEach(key => (copy[key] = f[key]));
      return copy;
    });
    const button = document.createElement("button");
    button.textContent = "Cue " + ++cueCount;
    button.style.display = "block";
    button.style.marginTop = "6px";
    button.addEventListener("click", () => {
      fixtures.forEach((f, i) => Object.assign(f, look[i]));
      refresh();
    });
    $("#cues").appendChild(button);
  }
  $("#cues button").addEventListener("click", recordCue);
  $$("button").find(b => b.textContent.trim() === "Record")
    .addEventListener("click", recordCue);

  // House lights brighten the background
  $("#foh").addEventListener("input", e => {
    const v = Math.round(e.target.value * 0.8);
    document.body.style.backgroundColor = `rgb(${v}, ${v}, ${v})`;
  });

  // ---------- Effects ----------
  // p runs from 0 to 1 over each cycle
  const wave = p => (1 - Math.cos(p * 2 * Math.PI)) / 2; // smooth 0 -> 1 -> 0

  const colourEffects = {
    flames: p => `hsl(${10 + wave(p * 3) * 35}, 100%, 50%)`,
    aqua: p => `hsl(${180 + wave(p) * 55}, 100%, 50%)`,
    rainbow: p => `hsl(${p * 360}, 100%, 50%)`,
    pink: p => `hsl(${258 + wave(p) * 68}, 100%, 50%)`,
    field: p => `hsl(${65 + wave(p) * 68}, 100%, 50%)`,
    aurora: p => `hsl(${180 + wave(p) * 100}, 100%,50%)`,
  };

  const intensityEffects = {
    onoff: p => (p < 0.5 ? 1 : 0),
    sine: p => 1 - wave(p),
    sawtooth: p => p,
    rsawtooth: p => 1 - p,
    accordian: p => Math.abs(Math.sin(p * p * 6 * Math.PI)),
    hs: p => (p < 0.9 ? Math.max(0, p + 0.1 * Math.sin(p * 20 * Math.PI)) : 0),
    lightning: p => {
      const flash = (p < 0.05) || (p > 0.1 && p < 0.13) || (p > 0.6 && p < 0.63);
      return flash ? 1 : 0.03;
    }
  };

  // Each returns an angle in degrees. n is the lamp number, so pairs mirror
  const movementEffects = {
    swing: (p, n) => Math.sin(p * 2 * Math.PI) * 30 * (n ? -1 : 1),
    drunken: (p, n) => {
      const t = (p + n * 0.3) * 2 * Math.PI;
      return Math.sin(t) * 40 + Math.sin(t * 3) * 20;
    },
    ballyhoo: (p, n) => {
      const t = (p + n * 0.5) * 2 * Math.PI;
      return Math.sin(t * 2) * 50 + Math.sin(t * 5) * 25;
    }
  };

  // ---------- Animation loop ----------
  let last = performance.now();

  function animate(now) {
    const seconds = Math.min((now - last) / 1000, 0.1);
    last = now;

    fixtures.forEach(f => {
      // Speed slider: 0 = slow, 100 = fast. Numbers are cycles per second
      const advance = (name, speed, base) => {
        const rate = base * (0.2 + speed / 50);
        f.phase[name] = (f.phase[name] + seconds * rate) % 1;
        return f.phase[name];
      };
      const c = advance("colour", f.colourSpeed, 0.25);
      const i = advance("intensity", f.intensitySpeed, 0.7);
      const m = advance("movement", f.movementSpeed, 0.2);

      const colour = colourEffects[f.colourFx]?.(c) ?? f.colour;
      let brightness = (f.level / 100) * (intensityEffects[f.intensityFx]?.(i) ?? 1);

      // Shutter strobe, 1 to 10 flashes per second
      if (f.strobe > 0) {
        const hz = 1 + (f.strobe / 100) * 9;
        if (((now / 1000) * hz) % 1 > 0.5) brightness = 0;
      }

      f.lamps.forEach((lamp, n) => {
        const offset = f.moves ? movementEffects[f.movementFx]?.(m, n) ?? 0 : 0;
        lamp.style.opacity = brightness;
        lamp.style.rotate = Number(lamp.dataset.base) + offset + "deg";
        lamp.style.filter = `saturate(0) brightness(2) invert(1) drop-shadow(0 0 0 ${colour})`;
      });
    });

    requestAnimationFrame(animate);
  }

  tab(null, "home");
  refresh();
  requestAnimationFrame(animate);
});
