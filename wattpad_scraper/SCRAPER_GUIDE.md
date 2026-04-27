# REDDoor Content Intelligence Scraper — User Guide

This guide explains how to set up and run the production-grade Wattpad scraper for the REDDoor project. This system extracts high-quality romantic tension, emotional intimacy, and story-native erotic tension for AI training and retrieval.

---

## 1. Prerequisites

* **Python 3.9+** installed.
* **Stable Internet Connection** (Residential IP or VPN recommended).
* **Playwright Browsers** (The system uses Chromium).

---

## 2. Installation

1. **Clone the repository** (if not already done).
2. **Navigate to the scraper directory**:
   ```bash
   cd wattpad_scraper
   ```
3. **Create a virtual environment**:
   ```bash
   python -m venv venv
   ```
4. **Activate the virtual environment**:
   * **Windows**: `.\venv\Scripts\activate`
   * **Mac/Linux**: `source venv/bin/activate`
5. **Install dependencies**:
   ```bash
   pip install -r requirements.txt
   ```
6. **Install Playwright browsers**:
   ```bash
   playwright install chromium
   ```

---

## 3. Configuration

The scraper is controlled via the `.env` file. Copy the provided `.env.example` to `.env` and configure the following:

### Core Settings
* `TARGET_STORIES`: The number of stories to discover (default: **2000**).
* `TOP_STORIES`: The number of filtered stories to actually scrape (default: **2000**).
* `HEADLESS`: Set to `true` to run without a visible browser window.

### AI Scoring (Disabled by Default)
The system is currently optimized for **bulk data collection**. AI scoring is disabled in `bulk_scraper.py` to maximize speed and eliminate API costs.

---

## 4. Running the Scraper

### A. Bulk Production Scraping (Primary Mode)
This mode handles the full pipeline: **Discovery → Filtering → Extraction**. It uses **3 concurrent workers** to scrape multiple stories at once, making it suitable for thousands of entries.

```bash
python bulk_scraper.py
```

### B. Scalability Tuning
The system is pre-configured with **120+ specialized search queries** covering a vast range of romantic tropes. If you need even more volume:
1. Open `config.py`.
2. Add more terms to the `SEARCH_QUERIES` list.
3. The scraper will automatically deduplicate and find only new stories.

---

## 5. Output Files

All data is saved in the `data/` directory:
* `discovered_stories.json`: List of all stories found via search.
* `filtered_stories.json`: Stories that passed the quality check (**25k+ reads**, **500+ votes**).
* `story_excerpts.json`: **Final Output.** Contains high-fidelity chapter text and metadata.
* `scraper.log`: Detailed real-time execution logs.

---

## 6. Performance & Speed
The scraper is optimized for high-volume collection:
* **Asynchronous Workers:** Scrapes 3 stories in parallel.
* **Smart Throttling:** Balanced pacing to avoid IP bans while maintaining speed.
* **Resume Support:** If the scraper stops, simply restart it. It will pick up exactly where it left off without duplicating work.

---

## 6. Troubleshooting

### IP Blocking / Timeouts
Wattpad aggressively blocks datacenter and cloud IPs. If you see `TimeoutError` or `ERR_CONNECTION_TIMED_OUT`:
* **Use a Residential VPN:** Connect to a residential-style server (e.g., Proton VPN Japanese server has been verified working).
* **Increase Timeouts:** If your connection is slow, increase `PAGE_TIMEOUT_MS` in `.env` to `60000`.

### Missing Excerpts
If the scraper finds stories but fails to extract chapters:
* The system is designed to click the "Parts" tab on Wattpad. If the UI changes, update the selectors in `scrape_story.py`.

---

## 7. Monitoring Progress
The scraper provides real-time logs in the terminal. In bulk mode, it uses 3 concurrent browser workers to maximize speed. You can monitor `data/scraper.log` for detailed step-by-step progress.
