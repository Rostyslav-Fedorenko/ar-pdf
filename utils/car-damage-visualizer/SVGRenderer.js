const fs = require("fs");
const path = require("path");

class SVGRenderer {
  constructor() {
    this.svgCache = new Map();
    this.loadErrors = new Map();
    this.retryAttempts = new Map();
    this.maxRetries = 3;
  }

  loadSVGFile(svgPath) {
    try {
      if (this.svgCache.has(svgPath)) {
        return this.svgCache.get(svgPath);
      }

      if (this.loadErrors.has(svgPath)) {
        const errorInfo = this.loadErrors.get(svgPath);
        const retryCount = this.retryAttempts.get(svgPath) || 0;

        if (retryCount >= this.maxRetries) {
          console.warn(
            `SVG file ${svgPath} failed to load after ${this.maxRetries} attempts. Last error: ${errorInfo.message}`
          );
          return null;
        }
      }

      if (!fs.existsSync(svgPath)) {
        const error = new Error(`SVG file not found: ${svgPath}`);
        this.loadErrors.set(svgPath, error);
        console.warn(error.message);
        return null;
      }

      const svgContent = fs.readFileSync(svgPath, "utf-8");

      if (!this.isValidSVGContent(svgContent)) {
        const error = new Error(`Invalid SVG content in file: ${svgPath}`);
        this.loadErrors.set(svgPath, error);
        console.error(error.message);
        return null;
      }

      this.svgCache.set(svgPath, svgContent);
      this.loadErrors.delete(svgPath);
      this.retryAttempts.delete(svgPath);

      return svgContent;
    } catch (error) {
      console.error(`Error loading SVG file ${svgPath}:`, error.message);

      const retryCount = this.retryAttempts.get(svgPath) || 0;
      this.retryAttempts.set(svgPath, retryCount + 1);
      this.loadErrors.set(svgPath, error);

      return null;
    }
  }

  applySVGColor(svgContent, color) {
    if (!svgContent) {
      return "";
    }

    try {
      const isSuccess = /^#?007bff$/i.test(color);
      const fillColor = isSuccess
        ? "rgba(1, 61, 153, 0.32)"
        : "rgba(242, 55, 55, 0.32)";
      const strokeColor = isSuccess ? "#0151CC" : "#F23737";

      let modifiedSVG = svgContent
        .replace(/fill="[^"]*"/g, `fill="${fillColor}"`)
        .replace(/stroke="[^"]*"/g, `stroke="${strokeColor}"`)
        .replace(/fill-opacity="[^"]*"/g, 'fill-opacity="0.32"')
        .replace(/stroke-width="[^"]*"/g, 'stroke-width="2.5"');

      // Ensure stroke-width exists on common shape tags
      modifiedSVG = modifiedSVG.replace(
        /<(path|polygon|polyline|rect|circle|ellipse)(\s[^>]*)?>/g,
        (m) => {
          return m.includes("stroke-width=")
            ? m
            : m.replace(/>$/, ' stroke-width="2.5">');
        }
      );

      return modifiedSVG;
    } catch (error) {
      console.error("Error applying SVG color:", error.message);
      return svgContent;
    }
  }

  createPositionedSVG(
    svgContent,
    position,
    color,
    elementId,
    widthPercentOverride = undefined,
    absolutePx = undefined,
    preserveAspectRatio = undefined
  ) {
    if (
      !svgContent ||
      !position ||
      typeof position.x === "undefined" ||
      typeof position.y === "undefined"
    ) {
      return "";
    }

    try {
      const coloredSVG = this.applySVGColor(svgContent, color);

      const viewBoxMatch = coloredSVG.match(/viewBox="([^"]*)"/);
      const widthMatch = coloredSVG.match(/width="([^"]*)"/);
      const heightMatch = coloredSVG.match(/height="([^"]*)"/);

      const viewBox = viewBoxMatch ? viewBoxMatch[1] : "0 0 100 100";
      const originalWidth = widthMatch ? widthMatch[1] : "100";
      const originalHeight = heightMatch ? heightMatch[1] : "100";

      const svgContentMatch = coloredSVG.match(/<svg[^>]*>(.*?)<\/svg>/s);
      const innerSVGContent = svgContentMatch ? svgContentMatch[1] : "";

      const isSuccess = /^#?007bff$/i.test(color);

      if (absolutePx && typeof absolutePx === "object") {
        const { x, y, widthPx, heightPx } = absolutePx;
        const widthStyle =
          typeof widthPx === "number" && widthPx > 0
            ? `width: ${widthPx}px;`
            : "";
        const heightStyle =
          typeof heightPx === "number" && heightPx > 0
            ? `height: ${heightPx}px;`
            : "height: auto;";
        const par =
          typeof preserveAspectRatio === "string" && preserveAspectRatio
            ? preserveAspectRatio
            : "xMidYMid meet";

        const positionedSVG = `
          <svg 
            id="${elementId}"
            class="damage-svg-element ${isSuccess ? "success" : "error"}"
            style="position: absolute; top: ${y}px; left: ${x}px; transform: translate(-50%, -50%); ${widthStyle} ${heightStyle} z-index: 10;"
            viewBox="${viewBox}"
            xmlns="http://www.w3.org/2000/svg"
            preserveAspectRatio="${par}"
          >
            ${innerSVGContent}
          </svg>
        `;

        return positionedSVG.trim();
      }

      let widthPercent =
        typeof widthPercentOverride === "number" && widthPercentOverride > 0
          ? widthPercentOverride
          : 30;
      const idLower = (elementId || "").toLowerCase();
      if (
        idLower.includes("bumper") ||
        idLower.includes("hood") ||
        idLower.includes("trunk")
      ) {
        widthPercent = 60;
      } else if (idLower.includes("door")) {
        widthPercent = 28;
      } else if (idLower.includes("fender")) {
        widthPercent = 22;
      } else if (idLower.includes("pillar") || idLower.includes("rail")) {
        widthPercent = 16;
      } else if (
        idLower.includes("headlight") ||
        idLower.includes("fog") ||
        idLower.includes("light")
      ) {
        widthPercent = 14;
      } else if (idLower.includes("mirror") || idLower.includes("skirt")) {
        widthPercent = 12;
      }

      const positionedSVG = `
        <svg 
          id="${elementId}"
          class="damage-svg-element ${isSuccess ? "success" : "error"}"
          style="position: absolute; top: ${position.y}%; left: ${
        position.x
      }%; transform: translate(-50%, -50%); width: ${widthPercent}%; height: auto; z-index: 10;"
          viewBox="${viewBox}"
          xmlns="http://www.w3.org/2000/svg"
          preserveAspectRatio="xMidYMid meet"
        >
          ${innerSVGContent}
        </svg>
      `;

      return positionedSVG.trim();
    } catch (error) {
      console.error("Error creating positioned SVG:", error.message);
      return "";
    }
  }

  renderSVGElement(visualElement) {
    if (!visualElement || visualElement.type !== "svg") {
      return "";
    }

    try {
      const svgContent = this.loadSVGFile(visualElement.svgPath);

      if (!svgContent) {
        console.warn(
          `Could not load SVG for element ${visualElement.id}, using fallback`
        );

        return this.createFallbackSVG(
          visualElement.position,
          visualElement.color,
          visualElement.id,
          visualElement.damageData.number
        );
      }

      const svg = this.createPositionedSVG(
        svgContent,
        visualElement.position,
        visualElement.color,
        visualElement.id,
        visualElement.widthPercent,
        visualElement.positionPx ||
          visualElement.widthPx ||
          visualElement.heightPx
          ? {
              ...(visualElement.positionPx || {}),
              widthPx: visualElement.widthPx,
              heightPx: visualElement.heightPx,
            }
          : undefined,
        visualElement.preserveAspectRatio
      );

      const isSuccess = /^#?007bff$/i.test(visualElement.color);
      const pad = (n) => (typeof n === "number" && n < 10 ? `0${n}` : `${n}`);
      const paddedNumber = pad(visualElement.damageData?.number);
      const badgeStyle = visualElement.positionPx
        ? `top:${visualElement.positionPx.y}px; left:${visualElement.positionPx.x}px;`
        : `top:${visualElement.position.y}%; left:${visualElement.position.x}%;`;
      const ring1Color = isSuccess
        ? "rgba(1, 101, 255, 0.14)"
        : "rgba(242, 55, 55, 0.14)";
      const ring2Color = isSuccess
        ? "rgba(1, 101, 255, 0.08)"
        : "rgba(242, 55, 55, 0.08)";
      const badge = `
        <div class="damage-number-badge-ring ring2" style="position:absolute; ${badgeStyle} transform: translate(-50%, -50%); width: 60px; height: 60px; border-radius:50%; background:${ring2Color}; z-index: 5;"></div>
        <div class="damage-number-badge-ring ring1" style="position:absolute; ${badgeStyle} transform: translate(-50%, -50%); width: 45px; height: 45px; border-radius:50%; background:${ring1Color}; z-index: 7;"></div>
        <div 
          class="damage-number-badge ${isSuccess ? "success" : "error"}"
          style="position:absolute; ${badgeStyle} transform: translate(-50%, -50%); background:${
        visualElement.color
      }; width: 32px; height: 32px; border-radius:50%; display:flex; align-items:center; justify-content:center; color:#fff; font-weight:700; font-size:14px; z-index: 25;"
          title="${visualElement.damageData?.label || ""}"
        >${paddedNumber ?? ""}</div>
      `;

      return `${svg}\n${badge}`;
    } catch (error) {
      console.error(
        `Error rendering SVG element ${visualElement.id}:`,
        error.message
      );

      return this.createFallbackSVG(
        visualElement.position,
        visualElement.color,
        visualElement.id,
        visualElement.damageData.number
      );
    }
  }

  renderSVGElements(visualElements) {
    if (!Array.isArray(visualElements)) {
      return "";
    }

    const svgElements = visualElements
      .filter((element) => element && element.type === "svg")
      .map((element) => this.renderSVGElement(element))
      .filter((html) => html.length > 0);

    return svgElements.join("\n");
  }

  createSVGOverlay(svgElementsHTML) {
    if (!svgElementsHTML || svgElementsHTML.trim().length === 0) {
      return "";
    }

    return `
      <div class="car-damage-overlay">
        ${svgElementsHTML}
      </div>
    `;
  }

  optimizeSVGForPDF(svgContent) {
    if (!svgContent) {
      return "";
    }

    try {
      let optimizedSVG = svgContent.replace(/xmlns:xlink="[^"]*"/g, "");

      optimizedSVG = optimizedSVG.replace(
        /fill-opacity="[^"]*"/g,
        'fill-opacity="0.8"'
      );

      optimizedSVG = optimizedSVG.replace(
        /<svg([^>]*)>/,
        '<svg$1 style="-webkit-print-color-adjust: exact; color-adjust: exact;">'
      );

      return optimizedSVG;
    } catch (error) {
      console.error("Error optimizing SVG for PDF:", error.message);
      return svgContent;
    }
  }

  clearCache() {
    this.svgCache.clear();
    this.loadErrors.clear();
    this.retryAttempts.clear();
  }

  getCacheStats() {
    return {
      cachedFiles: this.svgCache.size,
      cacheKeys: Array.from(this.svgCache.keys()),
      errorCount: this.loadErrors.size,
      errorFiles: Array.from(this.loadErrors.keys()),
      retryAttempts: Object.fromEntries(this.retryAttempts),
    };
  }

  getLoadErrors() {
    const errors = [];

    for (const [filePath, error] of this.loadErrors.entries()) {
      const retryCount = this.retryAttempts.get(filePath) || 0;

      errors.push({
        filePath,
        error: error.message,
        retryCount,
        maxRetriesReached: retryCount >= this.maxRetries,
      });
    }

    return errors;
  }

  createFallbackSVG(position, color, elementId, damageNumber) {
    const isSuccess = /^#?007bff$/i.test(color);
    const fillColor = isSuccess
      ? "rgba(1, 61, 153, 0.32)"
      : "rgba(242, 55, 55, 0.32)";
    const strokeColor = isSuccess ? "#0151cc" : "#f23737";
    const number =
      typeof damageNumber === "number" && damageNumber < 10
        ? `0${damageNumber}`
        : `${damageNumber}`;
    return `
      <svg 
        id="${elementId}"
        class="damage-svg-element fallback-svg ${
          isSuccess ? "success" : "error"
        }"
        style="position: absolute; top: ${position.y}%; left: ${
      position.x
    }%; transform: translate(-50%, -50%); width: 40px; height: 40px; z-index: 10;"
        viewBox="0 0 40 40"
        xmlns="http://www.w3.org/2000/svg"
      >
        <circle cx="20" cy="20" r="18" fill="${fillColor}" fill-opacity="0.32" stroke="${strokeColor}" stroke-width="2.5"/>
        <text x="20" y="25" text-anchor="middle" fill="white" font-size="14" font-weight="bold">${number}</text>
        <title>Fallback SVG for damage ${damageNumber}</title>
      </svg>
    `;
  }

  isValidSVG(svgPath) {
    try {
      const svgContent = this.loadSVGFile(svgPath);

      if (!svgContent) {
        return false;
      }

      return this.isValidSVGContent(svgContent);
    } catch (error) {
      console.error(`Error validating SVG ${svgPath}:`, error.message);
      return false;
    }
  }

  isValidSVGContent(svgContent) {
    if (!svgContent || typeof svgContent !== "string") {
      return false;
    }

    if (!svgContent.includes("<svg") || !svgContent.includes("</svg>")) {
      return false;
    }

    const svgMatch = svgContent.match(/<svg[^>]*>(.*?)<\/svg>/s);
    if (!svgMatch || !svgMatch[1].trim()) {
      return false;
    }

    const dangerousPatterns = [
      /<script/i,
      /javascript:/i,
      /on\w+\s*=/i,
      /<iframe/i,
      /<object/i,
      /<embed/i,
    ];

    for (const pattern of dangerousPatterns) {
      if (pattern.test(svgContent)) {
        console.warn("SVG contains potentially dangerous content");
        return false;
      }
    }

    return true;
  }

  createTestSVG(position, color, label) {
    return `
      <svg 
        class="damage-svg-element test-svg"
        style="position: absolute; top: ${position.y}%; left: ${position.x}%; transform: translate(-50%, -50%); width: 50px; height: 50px; z-index: 10;"
        viewBox="0 0 50 50"
        xmlns="http://www.w3.org/2000/svg"
      >
        <circle cx="25" cy="25" r="20" fill="${color}" fill-opacity="0.8" stroke="${color}" stroke-width="2"/>
        <text x="25" y="30" text-anchor="middle" fill="white" font-size="12" font-weight="bold">${label}</text>
      </svg>
    `;
  }
}

module.exports = SVGRenderer;
