<h1 align="center">Bubbly Maps: Find water bubblers near you</h1>

<p align="center">
  <img src="https://img.shields.io/github/v/tag/linusdotmy/bubblymaps?label=version">
  <img src="https://img.shields.io/github/actions/workflow/status/linusdotmy/bubblymaps/ci.yml?color=green">
  <img src="https://img.shields.io/badge/License-CC%20BY--NC%204.0-lightgrey">
  <img src="https://img.shields.io/github/issues/bubblymaps/bubblymaps?color=red">
  <img src="https://img.shields.io/github/issues-pr/bubblymaps/bubblymaps?color=orange">
  <img src="https://img.shields.io/github/stars/bubblymaps/bubblymaps?color=yellow">
</p>

This is an app I made the for the 2025 Premier's Coding Competition, winning the Open Platform category. It's a custom mapping website I made to map the world's water bubblers. The site currently has over 150,000 fountains indexed in the database. I have since archived the [original repository](https://github.com/linuskang/Premiers-Coding-Competition-2025) and continued maintaining my website here.

The previous versions from the competition can be accessed below:
- [linuskang/premiers-coding-competition-2025](https://github.com/linuskang/premiers-coding-competition-2025) (Version 1)
- [bubblymaps/bubblymaps](https://github.com/bubblymaps/bubblymaps) (Version 2)

This repository is version 3 of Bubbly, with the following tech stack:
- Next.js
- Material UI
- tRPC
- Prisma 8

### Access the website at [bubbly.linuskang.au](https://bubbly.linuskang.au).

## Contributing

This repository isn't currently accepting any code contributions. However, if you have any issues with the website (bugs, feature suggestions, etc), feel free to make an issue and I can take a look at it.

**Wanting to contribute to the fountain dataset?**

You can add your own submission for water bubblers. Simply just create a submission on the website, and I will review & publish it onto the site. Your name can/will be credited in the Bubbler details.

If you spot any issues with the information of a water bubbler, you can also request an edit, which can be approved if useful.

## Selfhosting

I use docker to host the public instance of Bubbly Maps. You can use this compose file to get started hosting your own dataset:

```yaml
services:
  app:
    image: ghcr.io/linusdotmy/bubblymaps:latest
    restart: unless-stopped
    ports:
      - "3000:3000"
    environment:
      DATABASE_URL: ${DATABASE_URL}

  db:
    image: postgres:18
    restart: unless-stopped
    environment:
      POSTGRES_USER: ${DB_USER}
      POSTGRES_PASSWORD: ${DB_PASSWORD}
      POSTGRES_DB: ${DB_NAME}
    volumes:
      - bubblymaps:/var/lib/postgresql

volumes:
  bubblymaps:
```

Keep in mind that you will need to fork this repository and rebuild the image with your own ``NEXT_PUBLIC_MAPTILER_API_KEY`` in your repository secrets.

## Credits & licensing

Bubbly Maps is licensed under the **Creative Commons Attribution Non Commercial 4.0**. You can view the license details [here](LICENSE).