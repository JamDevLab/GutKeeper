# Statistics in Home Assistant

**English** · [Deutsch](HOME-ASSISTANT.de.md)

The GutKeeper integration shows three images from your server on a Home Assistant dashboard: today, the last 7 days and the last 30 days. They contain the count, average, Bristol type and last bowel movement. Blood, pain, notes, food and medication are not included.

It needs a GutKeeper server (not the serverless app) and Home Assistant 2026.10 or newer. It does not work for accounts with end-to-end encryption, because the server cannot read their entries.

## Setup

1. **Allow it on the server:** set `STATS_IMAGES=1`. With `compose/all-options.yml` this goes into `.env`; with the short `docker-compose.yml` add `STATS_IMAGES: "1"` under `environment`. Then restart the container.
2. **Create a key:** in GutKeeper open *Settings → Security* (with several accounts: *Account and security*) → *Statistics in Home Assistant* → *Create access*. The key is shown only once.
3. **Install the integration:** copy the folder `custom_components/gutkeeper` from this repository into the `custom_components` folder of your Home Assistant configuration and restart Home Assistant. In HACS you can add this repository as a custom repository of type *Integration* instead, once the integration is part of a release.
4. **Add it:** *Settings → Devices & services → Add integration → GutKeeper*. Enter the address of your server and the key.
5. **Add the card:** edit a dashboard, add the *GutKeeper* card and choose an image. It uses the colors of your theme. The images also work in the built-in picture cards, where they keep their dark background.

Each person with a GutKeeper account can add their own access; add the integration once per account.

## Privacy

- **Who can see it:** anyone who can sign in to your Home Assistant can open the images, even if the card is on a dashboard only you use.
- **What Home Assistant stores:** the state of the image entities is the time of the last fetch, every 15 minutes, no matter whether anything changed. Counts and types are not written to the history. To leave out the timestamps too, exclude the entities in `configuration.yaml`:

  ```yaml
  recorder:
    exclude:
      entity_globs:
        - image.gutkeeper_*
  ```

- **The key** only opens the images, not your account. The server stores only a hash. Home Assistant keeps the key in its configuration, so it is also in Home Assistant backups. Without HTTPS it is readable on your home network.
- **Block it** at any time in the same place in GutKeeper. Changing your password or turning on end-to-end encryption blocks it as well. Home Assistant then asks for a new key.

## If something does not work

| Message | Cause |
| --- | --- |
| The server does not provide statistic images | `STATS_IMAGES=1` is missing, or the server is too old. |
| The key was rejected | The key was replaced or blocked, or not copied completely. |
| Can't connect | Wrong address or port, a self-signed certificate (turn off *Verify SSL certificate*), or the address redirects, for example from http to https. Enter the final address. |
| The day changes at the wrong time | Set `TZ` on the GutKeeper server. |
