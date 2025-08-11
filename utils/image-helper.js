const fs = require("fs");
const path = require("path");

function imageToBase64(imagePath) {
  try {
    const fullPath = path.resolve(imagePath);

    if (!fs.existsSync(fullPath)) {
      console.warn(`Image not found: ${fullPath}`);
      return imagePath;
    }

    const imageBuffer = fs.readFileSync(fullPath);
    const ext = path.extname(imagePath).toLowerCase();

    let mimeType;
    switch (ext) {
      case ".png":
        mimeType = "image/png";
        break;
      case ".jpg":
      case ".jpeg":
        mimeType = "image/jpeg";
        break;
      case ".gif":
        mimeType = "image/gif";
        break;
      case ".svg":
        mimeType = "image/svg+xml";
        break;
      default:
        mimeType = "image/png";
    }

    const base64 = imageBuffer.toString("base64");
    return `data:${mimeType};base64,${base64}`;
  } catch (error) {
    console.error(
      `Error converting image to base64: ${imagePath}`,
      error.message
    );
    return imagePath;
  }
}

function convertCarImagesToBase64(data) {
  const convertedData = JSON.parse(JSON.stringify(data));

  if (convertedData.sixthSection) {
    if (convertedData.sixthSection.carImage) {
      convertedData.sixthSection.carImage = imageToBase64(
        convertedData.sixthSection.carImage
      );
    }

    if (
      convertedData.sixthSection.rightSide &&
      convertedData.sixthSection.rightSide.carImage
    ) {
      convertedData.sixthSection.rightSide.carImage = imageToBase64(
        convertedData.sixthSection.rightSide.carImage
      );
    }

    if (
      convertedData.sixthSection.leftSide &&
      convertedData.sixthSection.leftSide.carImage
    ) {
      convertedData.sixthSection.leftSide.carImage = imageToBase64(
        convertedData.sixthSection.leftSide.carImage
      );
    }

    if (
      convertedData.sixthSection.backSide &&
      convertedData.sixthSection.backSide.carImage
    ) {
      convertedData.sixthSection.backSide.carImage = imageToBase64(
        convertedData.sixthSection.backSide.carImage
      );
    }

    if (
      convertedData.sixthSection.topSide &&
      convertedData.sixthSection.topSide.carImage
    ) {
      convertedData.sixthSection.topSide.carImage = imageToBase64(
        convertedData.sixthSection.topSide.carImage
      );
    }
  }

  return convertedData;
}

function getImageStats(data) {
  const stats = {
    totalImages: 0,
    convertedImages: 0,
    failedImages: 0,
    images: [],
  };

  if (data.sixthSection) {
    const imagePaths = [
      data.sixthSection.carImage,
      data.sixthSection.rightSide?.carImage,
      data.sixthSection.leftSide?.carImage,
      data.sixthSection.backSide?.carImage,
      data.sixthSection.topSide?.carImage,
    ].filter(Boolean);

    stats.totalImages = imagePaths.length;

    imagePaths.forEach((imagePath) => {
      const exists = fs.existsSync(path.resolve(imagePath));
      const size = exists ? fs.statSync(path.resolve(imagePath)).size : 0;

      stats.images.push({
        path: imagePath,
        exists,
        size: size,
        sizeKB: Math.round(size / 1024),
      });

      if (exists) {
        stats.convertedImages++;
      } else {
        stats.failedImages++;
      }
    });
  }

  return stats;
}

module.exports = {
  imageToBase64,
  convertCarImagesToBase64,
  getImageStats,
};
