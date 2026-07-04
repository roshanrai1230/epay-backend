import fs from 'fs';
import path from 'path';

/**
 * Decodes a Base64 data URI image string and saves it as a physical file in the local server uploads folder.
 * @param {string} base64Str - Base64 image payload (e.g. data:image/png;base64,...)
 * @param {string} prefix - File name prefix (e.g. 'product', 'slider', 'brand')
 * @returns {string} - Public relative URL path pointing to the saved image file on disk.
 */
export function saveBase64Image(base64Str, prefix = 'file') {
  // If it's already an external HTTP link or not a Base64 string, return it as is
  if (!base64Str || typeof base64Str !== 'string' || !base64Str.startsWith('data:image')) {
    return base64Str;
  }

  try {
    // Regex matches the mime type and base64 encoded data from the URI
    const matches = base64Str.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
    if (!matches || matches.length !== 3) {
      return base64Str;
    }

    const ext = matches[1].split('/')[1] || 'png'; // Get extension (e.g. png, jpeg, webp)
    const dataBuffer = Buffer.from(matches[2], 'base64');
    
    // Create unique filename
    const filename = `${prefix}-${Date.now()}-${Math.round(Math.random() * 1e9)}.${ext}`;
    const uploadDir = path.join(process.cwd(), 'uploads');

    // Create uploads folder if it doesn't exist
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }

    const filePath = path.join(uploadDir, filename);
    
    // Write buffer directly to file
    fs.writeFileSync(filePath, dataBuffer);
    console.log(`Saved base64 upload to disk: ${filePath}`);

    // Return the relative URL path that Express serves statically
    return `/uploads/${filename}`;
  } catch (error) {
    console.error('Failed to write base64 image payload to disk:', error);
    return base64Str; // Fallback
  }
}
export default saveBase64Image;
