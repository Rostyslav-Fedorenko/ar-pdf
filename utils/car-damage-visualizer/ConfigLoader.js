const fs = require("fs");
const path = require("path");

class ConfigLoader {
  constructor(configPath = null) {
    this.configPath =
      configPath || path.join(__dirname, "../damage-mapping.json");
    this.config = null;
    this.isLoaded = false;
    this.loadErrors = [];
    this.lastLoadTime = null;
    this.fallbackMode = false;
  }

  loadConfig() {
    try {
      if (this.isLoaded && this.config && !this.fallbackMode) {
        return this.config;
      }

      this.loadErrors = [];
      this.lastLoadTime = new Date();

      if (!fs.existsSync(this.configPath)) {
        const error = new Error(
          `Configuration file not found: ${this.configPath}`
        );
        this.loadErrors.push(error);
        throw error;
      }

      const configData = fs.readFileSync(this.configPath, "utf-8");

      try {
        this.config = JSON.parse(configData);
      } catch (parseError) {
        const error = new Error(
          `Invalid JSON in configuration file: ${parseError.message}`
        );
        this.loadErrors.push(error);
        throw error;
      }

      this.validateConfig(this.config);
      this.isLoaded = true;
      this.fallbackMode = false;

      return this.config;
    } catch (error) {
      console.error("Error loading configuration:", error.message);
      this.loadErrors.push(error);
      this.fallbackMode = true;

      const fallbackConfig = this.getFallbackConfig();
      this.config = fallbackConfig;
      this.isLoaded = true;

      console.warn("Switched to fallback configuration mode");
      return fallbackConfig;
    }
  }

  validateConfig(config) {
    const requiredSections = ["front", "right", "left", "back", "top"];
    const requiredColors = ["success", "error"];

    for (const section of requiredSections) {
      if (!config[section]) {
        throw new Error(`Missing required section: ${section}`);
      }
    }

    if (!config.colors) {
      throw new Error("Missing colors configuration");
    }

    for (const color of requiredColors) {
      if (!config.colors[color]) {
        throw new Error(`Missing color configuration: ${color}`);
      }
    }

    for (const section of requiredSections) {
      for (const [key, item] of Object.entries(config[section])) {
        this.validateMappingItem(item, `${section}.${key}`);
      }
    }
  }

  validateMappingItem(item, path) {
    const requiredFields = ["type", "position", "label"];

    for (const field of requiredFields) {
      if (!item[field]) {
        throw new Error(`Missing required field '${field}' in ${path}`);
      }
    }

    if (!["svg", "circle"].includes(item.type)) {
      throw new Error(
        `Invalid type '${item.type}' in ${path}. Must be 'svg' or 'circle'`
      );
    }

    if (!item.position.x || !item.position.y) {
      throw new Error(
        `Invalid position in ${path}. Must have x and y coordinates`
      );
    }

    if (item.type === "svg" && !item.svgFile) {
      throw new Error(`Missing svgFile for SVG type in ${path}`);
    }
  }

  getFallbackConfig() {
    console.warn("Using fallback configuration due to loading errors");

    return {
      front: {
        1: {
          type: "circle",
          position: { x: 50, y: 25 },
          label: "Передня частина",
        },
      },
      right: {
        1: {
          type: "circle",
          position: { x: 50, y: 50 },
          label: "Права сторона",
        },
      },
      left: {
        1: {
          type: "circle",
          position: { x: 50, y: 50 },
          label: "Ліва сторона",
        },
      },
      back: {
        1: {
          type: "circle",
          position: { x: 50, y: 75 },
          label: "Задня частина",
        },
      },
      top: {
        1: {
          type: "circle",
          position: { x: 50, y: 50 },
          label: "Дах",
        },
      },
      colors: {
        success: "#6ac170",
        error: "#f23737",
      },
      fallback: {
        circleSize: 30,
        fontSize: "14px",
        fontWeight: "bold",
        textColor: "white",
      },
    };
  }

  getConfigForView(carView) {
    const config = this.loadConfig();

    if (!config[carView]) {
      console.warn(`No configuration found for car view: ${carView}`);
      return {};
    }

    return config[carView];
  }

  getColors() {
    const config = this.loadConfig();
    return config.colors || { success: "#007bff", error: "#f23737" };
  }

  getFallbackSettings() {
    const config = this.loadConfig();
    return (
      config.fallback || {
        circleSize: 30,
        fontSize: "14px",
        fontWeight: "bold",
        textColor: "white",
      }
    );
  }

  reloadConfig() {
    this.isLoaded = false;
    this.config = null;
    this.fallbackMode = false;
    this.loadErrors = [];
    return this.loadConfig();
  }

  getLoadErrors() {
    return this.loadErrors;
  }

  isInFallbackMode() {
    return this.fallbackMode;
  }

  getConfigStats() {
    const config = this.loadConfig();
    const carViews = ["front", "right", "left", "back", "top"];

    const stats = {
      isLoaded: this.isLoaded,
      fallbackMode: this.fallbackMode,
      lastLoadTime: this.lastLoadTime,
      errorCount: this.loadErrors.length,
      viewStats: {},
    };

    carViews.forEach((view) => {
      if (config[view]) {
        const viewConfig = config[view];
        const mappings = Object.values(viewConfig);

        stats.viewStats[view] = {
          totalMappings: mappings.length,
          svgMappings: mappings.filter((m) => m.type === "svg").length,
          circleMappings: mappings.filter((m) => m.type === "circle").length,
        };
      } else {
        stats.viewStats[view] = {
          totalMappings: 0,
          svgMappings: 0,
          circleMappings: 0,
        };
      }
    });

    return stats;
  }

  checkConfigIntegrity() {
    const result = {
      isValid: true,
      errors: [],
      warnings: [],
    };

    try {
      const config = this.loadConfig();

      if (this.fallbackMode) {
        result.warnings.push("Configuration is running in fallback mode");
      }

      const requiredSections = [
        "front",
        "right",
        "left",
        "back",
        "top",
        "colors",
        "fallback",
      ];

      requiredSections.forEach((section) => {
        if (!config[section]) {
          result.errors.push(`Missing required section: ${section}`);
          result.isValid = false;
        }
      });

      if (config.colors) {
        if (!config.colors.success || !config.colors.error) {
          result.errors.push("Missing required color definitions");
          result.isValid = false;
        }
      }

      if (config.fallback) {
        const requiredFallbackFields = [
          "circleSize",
          "fontSize",
          "fontWeight",
          "textColor",
        ];
        requiredFallbackFields.forEach((field) => {
          if (!config.fallback[field]) {
            result.warnings.push(`Missing fallback setting: ${field}`);
          }
        });
      }
    } catch (error) {
      result.isValid = false;
      result.errors.push(`Configuration check failed: ${error.message}`);
    }

    return result;
  }
}

module.exports = ConfigLoader;
