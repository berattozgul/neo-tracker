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
 * Formats a Lunar Distance scale label cleanly.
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

      // Matte observatory obsidian backdrop (restrained, instrument-grade).
      const cx = width / 2;
      const cy = height / 2;
      const padding = 34;
      const maxPlotRadius = Math.max(60, Math.min(cx, cy) - padding);

      ctx.fillStyle = '#090c11';
      ctx.fillRect(0, 0, width, height);

      const subtleVignette = ctx.createRadialGradient(
        cx,
        cy,
        12,
        cx,
        cy,
        Math.max(width, height) * 0.68
      );
      subtleVignette.addColorStop(0, 'rgba(30, 39, 54, 0.34)');
      subtleVignette.addColorStop(1, 'rgba(9, 12, 17, 0)');
      ctx.fillStyle = subtleVignette;
      ctx.fillRect(0, 0, width, height);

      // Compute dynamic scale so Earth, 1 LD Moon orbit, and asteroid fit smoothly.
      const safeMissLd =
        Number.isFinite(missDistanceLunar) && missDistanceLunar > 0
          ? missDistanceLunar
          : 1;
      const maxViewLd = Math.max(1.45, safeMissLd * 1.22);
      const pxPerLd = maxPlotRadius / maxViewLd;
      const zoomRatio = BASELINE_VIEW_LD / maxViewLd;

      // Draw fine astrometric reticle axes & outer degree ticks.
      ctx.save();
      ctx.strokeStyle = 'rgba(139, 149, 165, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - maxPlotRadius - 8, cy);
      ctx.lineTo(cx + maxPlotRadius + 8, cy);
      ctx.moveTo(cx, cy - maxPlotRadius - 8);
      ctx.lineTo(cx, cy + maxPlotRadius + 8);
      ctx.stroke();

      // Subtle compass ticks around the outer plotting ring.
      for (let deg = 0; deg < 360; deg += 15) {
        const rad = (deg * Math.PI) / 180;
        const inner = deg % 45 === 0 ? maxPlotRadius - 5 : maxPlotRadius - 2.5;
        ctx.strokeStyle =
          deg % 45 === 0
            ? 'rgba(139, 149, 165, 0.28)'
            : 'rgba(139, 149, 165, 0.14)';
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(rad) * inner, cy + Math.sin(rad) * inner);
        ctx.lineTo(
          cx + Math.cos(rad) * maxPlotRadius,
          cy + Math.sin(rad) * maxPlotRadius
        );
        ctx.stroke();
      }

      // Draw concentric LD reference rings.
      const ringStepLd = getReferenceRingStepLd(maxViewLd);
      ctx.font = '10px "IBM Plex Mono", ui-monospace, monospace';
      ctx.fillStyle = 'rgba(139, 149, 165, 0.55)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';

      for (
        let ringLd = ringStepLd;
        ringLd <= maxViewLd + 1e-6;
        ringLd += ringStepLd
      ) {
        if (Math.abs(ringLd - 1) < 0.01) {
          continue;
        }
        const r = ringLd * pxPerLd;
        if (r < 12 || r > maxPlotRadius + 2) {
          continue;
        }
        ctx.strokeStyle = 'rgba(139, 149, 165, 0.12)';
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillText(formatLdLabel(ringLd), cx, cy - r - 3);
      }
      ctx.restore();

      // Draw Moon Orbit (1 LD) as a crisp dashed circle.
      const trueMoonRadiusPx = 1 * pxPerLd;
      const moonOrbitClamped = trueMoonRadiusPx < 9;
      const drawnMoonRadiusPx = moonOrbitClamped ? 9 : trueMoonRadiusPx;

      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(182, 194, 210, 0.72)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy, drawnMoonRadiusPx, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw Moon body on the 1 LD dashed orbit.
      const moonAngle = (-3 * Math.PI) / 4;
      const moonX = cx + Math.cos(moonAngle) * drawnMoonRadiusPx;
      const moonY = cy + Math.sin(moonAngle) * drawnMoonRadiusPx;

      ctx.fillStyle = '#c8d1dc';
      ctx.beginPath();
      ctx.arc(moonX, moonY, moonOrbitClamped ? 2.3 : 3.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = '10px "IBM Plex Mono", ui-monospace, monospace';
      ctx.fillStyle = '#b4bfd0';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        moonOrbitClamped ? '1 LD (min ring)' : '1 LD · Moon Orbit',
        moonX - 7,
        moonY - 2
      );
      ctx.restore();

      // Draw Earth at center.
      const earthRadiusPx = moonOrbitClamped
        ? 3.6
        : Math.max(4.5, Math.min(8, trueMoonRadiusPx * 0.17));

      ctx.save();
      ctx.strokeStyle = 'rgba(96, 165, 250, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, earthRadiusPx + 3, 0, Math.PI * 2);
      ctx.stroke();

      const earthBody = ctx.createRadialGradient(
        cx - earthRadiusPx * 0.25,
        cy - earthRadiusPx * 0.25,
        1,
        cx,
        cy,
        earthRadiusPx
      );
      earthBody.addColorStop(0, '#93c5fd');
      earthBody.addColorStop(0.65, '#3b82f6');
      earthBody.addColorStop(1, '#1d4ed8');
      ctx.fillStyle = earthBody;
      ctx.beginPath();
      ctx.arc(cx, cy, earthRadiusPx, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = '600 10px "IBM Plex Sans", sans-serif';
      ctx.fillStyle = '#e5e9f0';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText('Earth', cx, cy + earthRadiusPx + 6);
      ctx.restore();

      // Plot the asteroid at its exact closest-approach distance (LD).
      const asteroidRadiusPx = Math.min(
        maxPlotRadius,
        Math.max(earthRadiusPx + 6, safeMissLd * pxPerLd)
      );
      const approachAngle = -Math.PI / 6;
      const ax = cx + Math.cos(approachAngle) * asteroidRadiusPx;
      const ay = cy + Math.sin(approachAngle) * asteroidRadiusPx;

      const accentColor = isHazardous ? '#e05260' : '#e2a03f';

      ctx.save();
      ctx.strokeStyle = isHazardous
        ? 'rgba(224, 82, 96, 0.28)'
        : 'rgba(226, 160, 63, 0.28)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, asteroidRadiusPx, 0, Math.PI * 2);
      ctx.stroke();

      // Tangent flyby trajectory passing through closest approach.
      const tangentX = -Math.sin(approachAngle);
      const tangentY = Math.cos(approachAngle);
      const trackHalfLen = Math.min(86, maxPlotRadius * 0.52);

      const pathGradient = ctx.createLinearGradient(
        ax - tangentX * trackHalfLen,
        ay - tangentY * trackHalfLen,
        ax + tangentX * trackHalfLen,
        ay + tangentY * trackHalfLen
      );
      pathGradient.addColorStop(0, 'rgba(226, 160, 63, 0)');
      pathGradient.addColorStop(0.5, accentColor);
      pathGradient.addColorStop(1, 'rgba(226, 160, 63, 0)');

      ctx.strokeStyle = pathGradient;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(ax - tangentX * trackHalfLen, ay - tangentY * trackHalfLen);
      ctx.lineTo(ax + tangentX * trackHalfLen, ay + tangentY * trackHalfLen);
      ctx.stroke();

      // Radial miss-distance vector from Earth to asteroid.
      ctx.setLineDash([2, 3]);
      ctx.strokeStyle = isHazardous
        ? 'rgba(224, 82, 96, 0.62)'
        : 'rgba(226, 160, 63, 0.62)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(ax, ay);
      ctx.stroke();
      ctx.setLineDash([]);

      // Crisp asteroid marker + reticle ring.
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(ax, ay, 8.5, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.arc(ax, ay, 4, 0, Math.PI * 2);
      ctx.fill();

      // Asteroid miss-distance callout beside marker.
      const labelOffsetX = ax > width - 125 ? -12 : 12;
      ctx.textAlign = ax > width - 125 ? 'right' : 'left';
      ctx.textBaseline = 'bottom';
      ctx.font = '600 11px "IBM Plex Mono", ui-monospace, monospace';
      ctx.fillStyle = accentColor;
      ctx.fillText(`${safeMissLd.toFixed(2)} LD`, ax + labelOffsetX, ay - 3);

      ctx.textBaseline = 'top';
      ctx.font = '10px "IBM Plex Mono", ui-monospace, monospace';
      ctx.fillStyle = '#8b95a5';
      ctx.fillText(
        `${velocityKmPerSec.toFixed(1)} km/s`,
        ax + labelOffsetX,
        ay + 3
      );
      ctx.restore();

      // Top-left HUD overlay: object summary.
      ctx.save();
      ctx.font = '600 11px "IBM Plex Sans", sans-serif';
      ctx.fillStyle = '#eef2f6';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(asteroidName, 14, 12);

      ctx.font = '10px "IBM Plex Mono", ui-monospace, monospace';
      ctx.fillStyle = '#8b95a5';
      ctx.fillText(
        `${safeMissLd.toFixed(2)} LD · ${Math.round(missDistanceKm).toLocaleString('en-US')} km`,
        14,
        28
      );

      // Top-right HUD overlay: dynamic zoom & viewport radius.
      const zoomLabel =
        zoomRatio >= 0.01 ? `${zoomRatio.toFixed(2)}x` : `${zoomRatio.toExponential(1)}x`;

      ctx.textAlign = 'right';
      ctx.fillStyle = '#e2a03f';
      ctx.fillText(`ZOOM ${zoomLabel}`, width - 14, 12);
      ctx.fillStyle = '#687385';
      ctx.fillText(`R = ${maxViewLd.toFixed(1)} LD`, width - 14, 27);

      // Bottom-right visual scale bar.
      const scaleBarLd = ringStepLd;
      const scaleBarPx = Math.max(28, Math.min(110, scaleBarLd * pxPerLd));
      const actualBarLd = scaleBarPx / pxPerLd;
      const barRightX = width - 14;
      const barLeftX = barRightX - scaleBarPx;
      const barY = height - 16;

      ctx.strokeStyle = 'rgba(238, 242, 246, 0.7)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(barLeftX, barY - 4);
      ctx.lineTo(barLeftX, barY);
      ctx.lineTo(barRightX, barY);
      ctx.lineTo(barRightX, barY - 4);
      ctx.stroke();

      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = '#8b95a5';
      ctx.fillText(
        `Scale: ${formatLdLabel(Number(actualBarLd.toFixed(2)))}`,
        barRightX,
        barY - 6
      );

      // Bottom-left reference note.
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = '#5a6475';
      ctx.fillText('1 LD = 384,400 km (mean Earth–Moon)', 14, height - 12);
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
