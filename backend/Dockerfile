FROM node:20-bookworm-slim

# Python for the ML service. A virtual environment avoids the system pip restrictions.
RUN apt-get update && apt-get install -y --no-install-recommends python3 python3-venv \
    && rm -rf /var/lib/apt/lists/* \
    && python3 -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"

WORKDIR /app

# Python dependencies first, so Docker can cache this layer
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

# Node dependencies
COPY package*.json ./
RUN npm install --omit=dev

# Everything else, including data/game_logs.csv
COPY . .

EXPOSE 5000
CMD ["node", "index.js"]