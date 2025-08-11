const path = require("path");
const fs = require("fs");
const CarDamageVisualizer = require("./car-damage-visualizer");

/**
 * Helper function to generate car damage visualization HTML
 * This function is designed to be used in EJS templates
 */
function generateCarDamageVisualization(carView, damageData, baseImagePath) {
  try {
    const visualizer = CarDamageVisualizer.create();
    const imagePath = baseImagePath || `assets/images/car-views/${carView}.png`;

    // Generate the visualization HTML
    const visualizationHTML = visualizer.render(
      damageData || [],
      carView,
      imagePath
    );

    // CSS is now included in main styles.css, no need to load separately
    const cssContent = "";

    return {
      html: visualizationHTML,
      css: cssContent,
      success: true,
    };
  } catch (error) {
    console.error("Error generating car damage visualization:", error.message);

    const errorHTML = `
      <div class="car-damage-container" data-car-view="${carView}">
        <img src="${
          baseImagePath || `assets/images/car-views/${carView}.png`
        }" alt="Car ${carView} view" class="car-damage-base-image">
        <div class="car-damage-overlay">
          <div class="car-damage-error" style="
            position: absolute;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            padding: 20px;
            background-color: #f8d7da;
            color: #721c24;
            border: 1px solid #f5c6cb;
            border-radius: 4px;
            text-align: center;
            max-width: 80%;
          ">
            <strong>Visualization Error:</strong><br>
            ${error.message}
          </div>
        </div>
      </div>
    `;

    return {
      html: errorHTML,
      css: "",
      success: false,
      error: error.message,
    };
  }
}

/**
 * Simplified function that returns just the HTML
 */
function renderCarDamageVisualization(carView, damageData, baseImagePath) {
  const result = generateCarDamageVisualization(
    carView,
    damageData,
    baseImagePath
  );
  return result.html;
}

/**
 * Function to get CSS content
 */
function getCarDamageCSS() {
  // CSS is now included in main styles.css
  return "";
}

module.exports = {
  generateCarDamageVisualization,
  renderCarDamageVisualization,
  getCarDamageCSS,
  /**
   * Returns complete damage list for a view, augmenting missing mapped parts
   * as success (not damaged). Useful for rendering full damage-card lists.
   */
  getCompleteDamageList(carView, damageData) {
    const visualizer = CarDamageVisualizer.create();
    // call internal helper to augment list
    return visualizer.buildCompleteDamageList(
      Array.isArray(damageData) ? damageData : [],
      carView
    );
  },
};
