/**
 * Safe deterministic Code-as-Renderer declarative scene execution engine inspired
 * strictly by the MIT-licensed code engine core of `lemomo-ai/lemo-opuscar`.
 * Strictly excludes any CC BY-NC styled Markdown prompts/presets.
 */

export type CodeSceneOp =
  | {
      kind: "rect";
      x: number;
      y: number;
      w: number;
      h: number;
      fill?: string;
      stroke?: string;
      lineWidth?: number;
    }
  | {
      kind: "circle";
      cx: number;
      cy: number;
      r: number;
      fill?: string;
      stroke?: string;
      lineWidth?: number;
    }
  | {
      kind: "line";
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      stroke: string;
      lineWidth?: number;
    }
  | {
      kind: "text";
      text: string;
      x: number;
      y: number;
      color: string;
      fontSize: number;
      align?: "left" | "center" | "right";
    };

export interface CodeSceneValidationResult {
  valid: boolean;
  errors: string[];
  opsCount: number;
}

const FORBIDDEN_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  { pattern: /\bMath\s*\.\s*random\s*\(/i, reason: "Math.random() breaks render determinism; use seeded math only." },
  { pattern: /\beval\s*\(/i, reason: "eval() is prohibited in the code scene sandbox." },
  { pattern: /\bnew\s+Function\b/i, reason: "Dynamic Function construction is prohibited." },
  { pattern: /\bfetch\s*\(|XMLHttpRequest|WebSocket/i, reason: "Network I/O is prohibited inside offline scene code." },
  { pattern: /\bDate\s*\.\s*now\s*\(/i, reason: "Date.now() is non-deterministic; use scene timeMs instead." },
  { pattern: /\bwindow\b|\bdocument\s*\.\s*cookie\b/i, reason: "DOM global escape is prohibited." },
];

/**
 * Validates optional user/script code strings or declarative `CodeSceneOp[]` arrays before rendering.
 */
export function validateCodeSceneSpec(
  ops: CodeSceneOp[],
  rawScript?: string,
  frameHeight = 720,
): CodeSceneValidationResult {
  const errors: string[] = [];
  if (rawScript) {
    for (const rule of FORBIDDEN_PATTERNS) {
      if (rule.pattern.test(rawScript)) {
        errors.push(rule.reason);
      }
    }
  }

  const minLegible = Math.round(frameHeight * 0.05);
  for (let i = 0; i < ops.length; i++) {
    const op = ops[i];
    if (op.kind === "text") {
      if (!Number.isFinite(op.fontSize) || op.fontSize < minLegible) {
        errors.push(`op[${i}] text "${op.text}" fontSize=${op.fontSize} violates >= 5% frame-height floor (${minLegible}px).`);
      }
    }
    if (op.kind === "circle" && (!Number.isFinite(op.r) || op.r <= 0)) {
      errors.push(`op[${i}] circle radius must be positive finite.`);
    }
    if (op.kind === "rect" && (op.w <= 0 || op.h <= 0)) {
      errors.push(`op[${i}] rect dimensions must be positive.`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    opsCount: ops.length,
  };
}

/**
 * Executes validated declarative code-scene instructions deterministically onto a 2D canvas.
 */
export function executeCodeSceneOps(
  ctx: CanvasRenderingContext2D,
  ops: CodeSceneOp[],
  frameHeight = 720,
): void {
  const check = validateCodeSceneSpec(ops, undefined, frameHeight);
  if (!check.valid) {
    throw new Error(`Code scene sandbox rejected ops: ${check.errors.join("; ")}`);
  }
  ctx.save();
  for (const op of ops) {
    switch (op.kind) {
      case "rect":
        if (op.fill) {
          ctx.fillStyle = op.fill;
          ctx.fillRect(op.x, op.y, op.w, op.h);
        }
        if (op.stroke) {
          ctx.strokeStyle = op.stroke;
          ctx.lineWidth = op.lineWidth ?? 2;
          ctx.strokeRect(op.x, op.y, op.w, op.h);
        }
        break;
      case "circle":
        ctx.beginPath();
        ctx.arc(op.cx, op.cy, op.r, 0, Math.PI * 2);
        if (op.fill) {
          ctx.fillStyle = op.fill;
          ctx.fill();
        }
        if (op.stroke) {
          ctx.strokeStyle = op.stroke;
          ctx.lineWidth = op.lineWidth ?? 2;
          ctx.stroke();
        }
        break;
      case "line":
        ctx.strokeStyle = op.stroke;
        ctx.lineWidth = op.lineWidth ?? 2;
        ctx.beginPath();
        ctx.moveTo(op.x1, op.y1);
        ctx.lineTo(op.x2, op.y2);
        ctx.stroke();
        break;
      case "text":
        ctx.fillStyle = op.color;
        ctx.font = `600 ${op.fontSize}px sans-serif`;
        ctx.textAlign = op.align ?? "left";
        ctx.textBaseline = "middle";
        ctx.fillText(op.text, op.x, op.y);
        break;
    }
  }
  ctx.restore();
}
