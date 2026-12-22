import { useEffect, useRef } from 'react';

export interface OrbitCanvasProps {
  asteroidName: string;
  missDistanceLunar: number;
  missDistanceKm: number;
  velocityKmPerSec: number;
  isHazardous: boolean;
}

/** Baseline view radius (in LD) corresponding to 1.00x zoom. */
const BASELINE_VIEW_LD = 2;

/**
 * Selects clean human-readable concentric grid ring steps (in LD)
 * for a given maximum plotted radius.
 */
function getReferenceRingStepLd(maxViewLd: number): number {
  const candidates = [0.25, 0.5, 1, 2, 5, 10, 20, 25, 50, 100, 250, 500];
  const targetStep = maxViewLd / 4;
  for (const step of candidates) {
    if (step >= targetStep) {
      return step;
    }
  }
  return Math.ceil(targetStep / 100) * 100;
}

/**
 * Formats a Lunar Distance scale bar label cleanly.
 */
function formatLdLabel(value: number): string {
  if (value >= 10) {
    return `${Math.round(value)} LD`;
  }
  if (Number.isInteger(value)) {
    return `${value} LD`;
  }
  return `${value.toFixed(2).replace(/\.?0+$/, '')} LD`;
}

export function OrbitCanvas({
  asteroidName,
  missDistanceLunar,
  missDistanceKm,
  velocityKmPerSec,
  isHazardous,
}: OrbitCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) {
      return;
    }

    const drawOrbitScene = () => {
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        return;
      }

      const rect = container.getBoundingClientRect();
      const width = Math.max(280, Math.floor(rect.width));
      const height = Math.max(240, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 3);

      // Configure backing store dimensions for crisp high-DPI rendering.
      const targetPixelWidth = Math.round(width * dpr);
      const targetPixelHeight = Math.round(height * dpr);
      if (
        canvas.width !== targetPixelWidth ||
        canvas.height !== targetPixelHeight
      ) {
        canvas.width = targetPixelWidth;
        canvas.height = targetPixelHeight;
      }

      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Clear and paint deep-space observatory backdrop.
      const cx = width / 2;
      const cy = height / 2;
      const padding = 34;
      const maxPlotRadius = Math.max(60, Math.min(cx, cy) - padding);

      const bgGradient = ctx.createRadialGradient(
        cx,
        cy,
        8,
        cx,
        cy,
        Math.max(width, height) * 0.7
      );
      bgGradient.addColorStop(0, '#0c1a36');
      bgGradient.addColorStop(0.55, '#070f21');
      bgGradient.addColorStop(1, '#04070f');
      ctx.fillStyle = bgGradient;
      ctx.fillRect(0, 0, width, height);

      // Compute dynamic scale so Earth, 1 LD Moon orbit, and asteroid fit smoothly.
      const safeMissLd =
        Number.isFinite(missDistanceLunar) && missDistanceLunar > 0
          ? missDistanceLunar
          : 1;
      const maxViewLd = Math.max(1.45, safeMissLd * 1.22);
      const pxPerLd = maxPlotRadius / maxViewLd;
      const zoomRatio = BASELINE_VIEW_LD / maxViewLd;

      // Draw subtle polar crosshairs.
      ctx.save();
      ctx.strokeStyle = 'rgba(148, 179, 232, 0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - maxPlotRadius - 10, cy);
      ctx.lineTo(cx + maxPlotRadius + 10, cy);
      ctx.moveTo(cx, cy - maxPlotRadius - 10);
      ctx.lineTo(cx, cy + maxPlotRadius + 10);
      ctx.stroke();

      // Draw concentric LD reference rings.
      const ringStepLd = getReferenceRingStepLd(maxViewLd);
      ctx.font = '10px "JetBrains Mono", ui-monospace, monospace';
      ctx.fillStyle = 'rgba(159, 178, 212, 0.45)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';

      for (
        let ringLd = ringStepLd;
        ringLd <= maxViewLd + 1e-6;
        ringLd += ringStepLd
      ) {
        // Skip the exact 1 LD ring here because the Moon's orbit renders it distinctly.
        if (Math.abs(ringLd - 1) < 0.01) {
          continue;
        }
        const r = ringLd * pxPerLd;
        if (r < 12 || r > maxPlotRadius + 2) {
          continue;
        }
        ctx.strokeStyle = 'rgba(148, 179, 232, 0.1)';
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillText(formatLdLabel(ringLd), cx, cy - r - 3);
      }
      ctx.restore();

      // Draw Moon Orbit (1 LD) as a dashed circle at true scale.
      const trueMoonRadiusPx = 1 * pxPerLd;
      const moonOrbitClamped = trueMoonRadiusPx < 9;
      const drawnMoonRadiusPx = moonOrbitClamped ? 9 : trueMoonRadiusPx;

      ctx.save();
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.78)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(cx, cy, drawnMoonRadiusPx, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw Moon body on the 1 LD dashed orbit (upper-left quadrant).
      const moonAngle = (-3 * Math.PI) / 4;
      const moonX = cx + Math.cos(moonAngle) * drawnMoonRadiusPx;
      const moonY = cy + Math.sin(moonAngle) * drawnMoonRadiusPx;

      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.arc(moonX, moonY, moonOrbitClamped ? 2.4 : 3.4, 0, Math.PI * 2);
      ctx.fill();

      // Label the 1 LD Moon orbit cleanly.
      ctx.font = '10px "JetBrains Mono", ui-monospace, monospace';
      ctx.fillStyle = '#cbd5e1';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        moonOrbitClamped ? '1 LD (min ring)' : '1 LD · Moon Orbit',
        moonX - 7,
        moonY - 2
      );
      ctx.restore();

      // Draw Earth at center with atmospheric glow.
      const earthRadiusPx = moonOrbitClamped
        ? 3.8
        : Math.max(4.5, Math.min(8.5, trueMoonRadiusPx * 0.18));

      ctx.save();
      const earthGlow = ctx.createRadialGradient(
        cx,
        cy,
        earthRadiusPx * 0.4,
        cx,
        cy,
        earthRadiusPx * 3.2
      );
      earthGlow.addColorStop(0, 'rgba(56, 189, 248, 0.45)');
      earthGlow.addColorStop(0.55, 'rgba(56, 189, 248, 0.14)');
      earthGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = earthGlow;
      ctx.beginPath();
      ctx.arc(cx, cy, earthRadiusPx * 3.2, 0, Math.PI * 2);
      ctx.fill();

      const earthBody = ctx.createRadialGradient(
        cx - earthRadiusPx * 0.3,
        cy - earthRadiusPx * 0.3,
        1,
        cx,
        cy,
        earthRadiusPx
      );
      earthBody.addColorStop(0, '#7dd3fc');
      earthBody.addColorStop(0.6, '#2563eb');
      earthBody.addColorStop(1, '#1e3a8a');
      ctx.fillStyle = earthBody;
      ctx.beginPath();
      ctx.arc(cx, cy, earthRadiusPx, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = '600 10px "Space Grotesk", sans-serif';
      ctx.fillStyle = '#eaf1ff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText('Earth', cx, cy + earthRadiusPx + 5);
      ctx.restore();

      // Plot the asteroid at its exact closest-approach distance (LD).
      const asteroidRadiusPx = Math.min(
        maxPlotRadius,
        Math.max(earthRadiusPx + 6, safeMissLd * pxPerLd)
      );
      const approachAngle = -Math.PI / 6; // 30 deg above horizontal right
      const ax = cx + Math.cos(approachAngle) * asteroidRadiusPx;
      const ay = cy + Math.sin(approachAngle) * asteroidRadiusPx;

      const accentColor = isHazardous ? '#f43f5e' : '#38bdf8';
      const accentGlow = isHazardous
        ? 'rgba(244, 63, 94, 0.38)'
        : 'rgba(56, 189, 248, 0.34)';

      // Draw closest-approach ring for the asteroid.
      ctx.save();
      ctx.strokeStyle = isHazardous
        ? 'rgba(244, 63, 94, 0.28)'
        : 'rgba(56, 189, 248, 0.26)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, asteroidRadiusPx, 0, Math.PI * 2);
      ctx.stroke();

      // Draw tangent flyby path passing through the closest-approach point.
      const tangentX = -Math.sin(approachAngle);
      const tangentY = Math.cos(approachAngle);
      const trackHalfLen = Math.min(90, maxPlotRadius * 0.55);

      const pathGradient = ctx.createLinearGradient(
        ax - tangentX * trackHalfLen,
        ay - tangentY * trackHalfLen,
        ax + tangentX * trackHalfLen,
        ay + tangentY * trackHalfLen
      );
      pathGradient.addColorStop(0, 'rgba(56, 189, 248, 0)');
      pathGradient.addColorStop(0.5, accentColor);
      pathGradient.addColorStop(1, 'rgba(56, 189, 248, 0)');

      ctx.strokeStyle = pathGradient;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(ax - tangentX * trackHalfLen, ay - tangentY * trackHalfLen);
      ctx.lineTo(ax + tangentX * trackHalfLen, ay + tangentY * trackHalfLen);
      ctx.stroke();

      // Draw radial miss-distance vector from Earth to asteroid.
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = isHazardous
        ? 'rgba(244, 63, 94, 0.65)'
        : 'rgba(56, 189, 248, 0.65)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(ax, ay);
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw glowing asteroid marker.
      const neoGlow = ctx.createRadialGradient(ax, ay, 1, ax, ay, 15);
      neoGlow.addColorStop(0, accentGlow);
      neoGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = neoGlow;
      ctx.beginPath();
      ctx.arc(ax, ay, 15, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.arc(ax, ay, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#eaf1ff';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Draw asteroid miss-distance callout beside marker.
      const labelOffsetX = ax > width - 125 ? -10 : 10;
      ctx.textAlign = ax > width - 125 ? 'right' : 'left';
      ctx.textBaseline = 'bottom';
      ctx.font = '600 11px "JetBrains Mono", ui-monospace, monospace';
      ctx.fillStyle = accentColor;
      ctx.fillText(`${safeMissLd.toFixed(2)} LD`, ax + labelOffsetX, ay - 3);

      ctx.textBaseline = 'top';
      ctx.font = '10px "JetBrains Mono", ui-monospace, monospace';
      ctx.fillStyle = '#9fb2d4';
      ctx.fillText(
        `${velocityKmPerSec.toFixed(1)} km/s`,
        ax + labelOffsetX,
        ay + 3
      );
      ctx.restore();

      // Top-left HUD overlay: object summary.
      ctx.save();
      ctx.font = '600 11px "Space Grotesk", sans-serif';
      ctx.fillStyle = '#eaf1ff';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(asteroidName, 14, 12);

      ctx.font = '10px "JetBrains Mono", ui-monospace, monospace';
      ctx.fillStyle = '#9fb2d4';
      ctx.fillText(
        `Miss: ${safeMissLd.toFixed(2)} LD (${Math.round(missDistanceKm).toLocaleString('en-US')} km)`,
        14,
        28
      );

      // Top-right HUD overlay: dynamic zoom & viewport radius.
      const zoomLabel =
        zoomRatio >= 1
          ? `${zoomRatio.toFixed(2)}x`
          : zoomRatio >= 0.01
            ? `${zoomRatio.toFixed(2)}x`
            : `${zoomRatio.toExponential(1)}x`;

      ctx.textAlign = 'right';
      ctx.fillStyle = '#38bdf8';
      ctx.fillText(`ZOOM ${zoomLabel}`, width - 14, 12);
      ctx.fillStyle = '#65799e';
      ctx.fillText(`RADIUS ${maxViewLd.toFixed(1)} LD`, width - 14, 27);

      // Bottom-right visual scale bar.
      const scaleBarLd = ringStepLd;
      const scaleBarPx = Math.max(28, Math.min(110, scaleBarLd * pxPerLd));
      const actualBarLd = scaleBarPx / pxPerLd;
      const barRightX = width - 14;
      const barLeftX = barRightX - scaleBarPx;
      const barY = height - 16;

      ctx.strokeStyle = 'rgba(234, 241, 255, 0.72)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(barLeftX, barY - 4);
      ctx.lineTo(barLeftX, barY);
      ctx.lineTo(barRightX, barY);
      ctx.lineTo(barRightX, barY - 4);
      ctx.stroke();

      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = '#9fb2d4';
      ctx.fillText(
        `Scale: ${formatLdLabel(Number(actualBarLd.toFixed(2)))}`,
        barRightX,
        barY - 6
      );

      // Bottom-left compact legend.
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = '#65799e';
      ctx.fillText('1 LD = 384,400 km (Earth–Moon)', 14, height - 12);
      ctx.restore();
    };

    drawOrbitScene();

    const resizeObserver = new ResizeObserver(() => {
      drawOrbitScene();
    });
    resizeObserver.observe(container);

    window.addEventListener('resize', drawOrbitScene);
    return () => {
      resizeObserver.disconnect();
      window.removeEventListener('resize', drawOrbitScene);
    };
  }, [asteroidName, missDistanceLunar, missDistanceKm, velocityKmPerSec, isHazardous]);

  return (
    <div className="orbit-canvas-wrapper" ref={containerRef}>
      <canvas
        ref={canvasRef}
        className="orbit-canvas"
        role="img"
        aria-label={`Orbital proximity diagram for ${asteroidName} passing Earth at ${missDistanceLunar.toFixed(2)} Lunar Distances relative to the 1 LD Moon orbit.`}
      />
    </div>
  );
}
