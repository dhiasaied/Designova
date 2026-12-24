// Every shape is drawn inside a w × h box whose top-left corner is the origin.
// Each function adds to the current path; the renderer fills it.
const TAU = Math.PI * 2;

const ellipse = (ctx, w, h, inset = 0, anticlockwise = false) => {
    ctx.moveTo(w - w * inset, h / 2);
    ctx.ellipse(w / 2, h / 2, w / 2 - w * inset, h / 2 - h * inset, 0, 0, TAU, anticlockwise);
    ctx.closePath();
};

const polar = (ctx, w, h, steps, radius) => {
    for (let i = 0; i <= steps; i += 1) {
        const angle = (i / steps) * TAU - Math.PI / 2;
        const r = radius(i / steps, i);
        const x = w / 2 + (Math.cos(angle) * r * w) / 2;
        const y = h / 2 + (Math.sin(angle) * r * h) / 2;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    }
    ctx.closePath();
};

export const shapes = {
    rect: (ctx, w, h) => ctx.rect(0, 0, w, h),
    round: (ctx, w, h) => ctx.roundRect(0, 0, w, h, Math.min(w, h) * 0.16),
    pill: (ctx, w, h) => ctx.roundRect(0, 0, w, h, Math.min(w, h) / 2),
    circle: (ctx, w, h) => ellipse(ctx, w, h),
    ring: (ctx, w, h) => {
        ellipse(ctx, w, h);
        ellipse(ctx, w, h, 0.13, true);
    },
    half: (ctx, w, h) => {
        ctx.moveTo(0, h);
        ctx.ellipse(w / 2, h, w / 2, h, 0, Math.PI, TAU);
        ctx.closePath();
    },
    quarter: (ctx, w, h) => {
        ctx.moveTo(0, h);
        ctx.lineTo(0, 0);
        ctx.ellipse(0, h, w, h, 0, -Math.PI / 2, 0);
        ctx.closePath();
    },
    arch: (ctx, w, h) => {
        const r = Math.min(w / 2, h);
        ctx.moveTo(0, h);
        ctx.lineTo(0, r);
        ctx.ellipse(w / 2, r, w / 2, r, 0, Math.PI, TAU);
        ctx.lineTo(w, h);
        ctx.closePath();
    },
    triangle: (ctx, w, h) => {
        ctx.moveTo(w / 2, 0);
        ctx.lineTo(w, h);
        ctx.lineTo(0, h);
        ctx.closePath();
    },
    star: (ctx, w, h) => polar(ctx, w, h, 10, (t, i) => (i % 2 ? 0.46 : 1)),
    burst: (ctx, w, h) => polar(ctx, w, h, 32, (t, i) => (i % 2 ? 0.82 : 1)),
    flower: (ctx, w, h) => polar(ctx, w, h, 160, (t) => 0.7 + 0.3 * Math.abs(Math.cos(t * Math.PI * 8)) ** 0.7),
    blob: (ctx, w, h) => polar(ctx, w, h, 90, (t) => 0.84 + 0.09 * Math.sin(t * TAU * 3 + 0.6) + 0.07 * Math.cos(t * TAU * 2)),
    heart: (ctx, w, h) => {
        ctx.moveTo(w * 0.5, h);
        ctx.bezierCurveTo(w * 0.12, h * 0.7, 0, h * 0.5, 0, h * 0.28);
        ctx.bezierCurveTo(0, h * -0.02, w * 0.38, h * -0.1, w * 0.5, h * 0.2);
        ctx.bezierCurveTo(w * 0.62, h * -0.1, w, h * -0.02, w, h * 0.28);
        ctx.bezierCurveTo(w, h * 0.5, w * 0.88, h * 0.7, w * 0.5, h);
        ctx.closePath();
    },
    leaf: (ctx, w, h) => {
        ctx.moveTo(w / 2, 0);
        ctx.bezierCurveTo(w * 1.16, h * 0.3, w * 1.16, h * 0.72, w / 2, h);
        ctx.bezierCurveTo(w * -0.16, h * 0.72, w * -0.16, h * 0.3, w / 2, 0);
        ctx.closePath();
    },
    drop: (ctx, w, h) => {
        ctx.moveTo(w / 2, 0);
        ctx.bezierCurveTo(w * 0.62, h * 0.24, w, h * 0.42, w, h * 0.66);
        ctx.bezierCurveTo(w, h * 0.86, w * 0.78, h, w / 2, h);
        ctx.bezierCurveTo(w * 0.22, h, 0, h * 0.86, 0, h * 0.66);
        ctx.bezierCurveTo(0, h * 0.42, w * 0.38, h * 0.24, w / 2, 0);
        ctx.closePath();
    },
    cloud: (ctx, w, h) => {
        ctx.moveTo(w * 0.2, h);
        ctx.bezierCurveTo(w * -0.06, h, w * -0.06, h * 0.52, w * 0.17, h * 0.52);
        ctx.bezierCurveTo(w * 0.17, h * 0.2, w * 0.42, h * 0.16, w * 0.47, h * 0.32);
        ctx.bezierCurveTo(w * 0.52, h * -0.12, w * 0.86, h * -0.08, w * 0.82, h * 0.42);
        ctx.bezierCurveTo(w * 1.06, h * 0.42, w * 1.06, h, w * 0.82, h);
        ctx.closePath();
    },
    arrow: (ctx, w, h) => {
        ctx.moveTo(0, h * 0.34);
        ctx.lineTo(w * 0.58, h * 0.34);
        ctx.lineTo(w * 0.58, 0);
        ctx.lineTo(w, h / 2);
        ctx.lineTo(w * 0.58, h);
        ctx.lineTo(w * 0.58, h * 0.66);
        ctx.lineTo(0, h * 0.66);
        ctx.closePath();
    },
    plus: (ctx, w, h) => {
        ctx.rect(w * 0.35, 0, w * 0.3, h);
        ctx.rect(0, h * 0.35, w * 0.351, h * 0.3);
        ctx.rect(w * 0.649, h * 0.35, w * 0.351, h * 0.3);
    },
    wave: (ctx, w, h) => {
        const crests = 4;
        ctx.moveTo(0, h);
        for (let i = 0; i <= 96; i += 1) {
            ctx.lineTo((i / 96) * w, h * (0.32 + 0.3 * Math.sin((i / 96) * TAU * crests)));
        }
        ctx.lineTo(w, h);
        ctx.closePath();
    },
    stripes: (ctx, w, h) => {
        for (let i = 0; i < 5; i += 1) ctx.rect(0, (h * i) / 5, w, h / 10);
    },
    dots: (ctx, w, h) => {
        for (let i = 0; i < 25; i += 1) {
            const x = ((i % 5) + 0.5) * (w / 5);
            const y = (Math.floor(i / 5) + 0.5) * (h / 5);
            ctx.moveTo(x + w * 0.045, y);
            ctx.ellipse(x, y, w * 0.045, h * 0.045, 0, 0, TAU);
        }
    },
    checker: (ctx, w, h) => {
        const columns = Math.max(2, Math.round(w / Math.min(w, h)) * 2);
        const rows = Math.max(2, Math.round(h / Math.min(w, h)) * 2);
        for (let y = 0; y < rows; y += 1) {
            for (let x = y % 2; x < columns; x += 2) ctx.rect((x * w) / columns, (y * h) / rows, w / columns, h / rows);
        }
    },
    squiggle: (ctx, w, h) => {
        const thickness = h * 0.36;
        const at = (t) => h / 2 + Math.sin(t * TAU * 3) * (h - thickness) * 0.5;
        for (let i = 0; i <= 90; i += 1) {
            const t = i / 90;
            if (i === 0) ctx.moveTo(0, at(0) - thickness / 2);
            else ctx.lineTo(t * w, at(t) - thickness / 2);
        }
        for (let i = 90; i >= 0; i -= 1) ctx.lineTo((i / 90) * w, at(i / 90) + thickness / 2);
        ctx.closePath();
    },
};
