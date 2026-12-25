# BlobOrbit's three.js

BlobOrbit ships three.js r128 with the unused parts left out, to download faster on slow phones.

To rebuild `public/products/bloborbit/vendor/three.min.js`:

    cd tools/bloborbit-three
    npm ci
    npm run build

The versions are pinned, so the same input gives the same file. If BlobOrbit starts using another part of three.js, add its name to `entry.js` first.
