# Bundles inbox

Put Reference Bundles here (`<name>-v<N>.pxbundle`: ready-made demos and guides to start from), then tell Claude Code "sync my inbox" or run
`node factory/factory.js sync`.

New references are installed and the file moves to `archive/<date>/bundles/`. What you have already stays as it is: when a bundle brings another
version of something, you are asked first. A bundle that cannot be installed stays here, with the reason.
