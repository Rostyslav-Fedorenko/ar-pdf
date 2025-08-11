const CarDamageVisualizer = require("./CarDamageVisualizer");
const DamageMapper = require("./DamageMapper");
const SVGRenderer = require("./SVGRenderer");
const FallbackRenderer = require("./FallbackRenderer");
const ConfigLoader = require("./ConfigLoader");

module.exports = {
  CarDamageVisualizer,
  DamageMapper,
  SVGRenderer,
  FallbackRenderer,
  ConfigLoader,

  create: (configPath = null) => new CarDamageVisualizer(configPath),

  version: "1.0.0",
};
