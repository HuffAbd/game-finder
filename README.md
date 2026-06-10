# Recommend Me A Game

## Overview

**Recommend Me A Game** is a web-based game recommendation application developed as part of my honours project. The aim of the project is to provide personalised video game recommendations based on a user’s existing gaming history and preferences.

The application allows users to either:

- connect their **Steam account** to import owned games and playtime data, or
- **manually add games** to their library

The system then analyses the user’s library, ratings, playtime, genres, and stated preferences to generate tailored recommendations using AI.

---

## Features

- Import games from a Steam library
- Manually add games to a personal library
- Rate games and log hours played
- Select favourite genres and play styles
- Generate personalised recommendations using AI
- View recommendation reasons and confidence levels
- Store user library and preferences between sessions
- Enrich game metadata using external game data sources

---

## Technologies Used

This project was built using:

- **React**
- **Vite**
- **Tailwind CSS**
- **JavaScript (ES Modules)**
- **RAWG API** for game search, genres, and metadata
- **Steam Web API / Steam Store API** for Steam profile and owned games
- **Google Gemini API** for AI-generated recommendations
- **Turso / libSQL** for persistence
- **Vercel serverless functions** for backend API handling

---

## How It Works

The application collects information about the user’s game library, including:

- games they own
- hours played
- ratings given by the user
- genre preferences
- preferred play styles

This data is then used to build a prompt for the AI recommendation system, which generates a list of suggested games along with reasons why each title matches the user’s gaming taste.

---

## Installation and Running the Project

### Prerequisites

Before running the project, make sure you have the following installed:

- **Node.js**
- **npm**

### Steps

1. Open **PowerShell** or **Command Prompt** as administrator 
2. Navigate to the project folder using `cd`
3. Run `npm install` to install the required dependencies
4. Run `npm run dev` to the development server
5. Vite will provide a local development link in the terminal, usually something similar to `http://localhost:5173/`
6. Open that link in your browser to use the application

> **Note:** Command Prompt is recommended over PowerShell, as PowerShell may sometimes block script execution depending on system execution policy settings.

---

## Notes for Running the Project

This project requires npm dependencies to be installed before running.

After opening the project folder in Command Prompt, run:

`npm install`

Then run:

`npm run dev`

Some features depend on external APIs and online services. If these services or configuration values are unavailable, parts of the application may not function exactly as in the original development environment.

The Gemini API Key has been changed due to a leak of the previous key

---

## Huthaifa Abdullah

Developed as part of an honours project.
