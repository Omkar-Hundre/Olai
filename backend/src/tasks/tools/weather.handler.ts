import { TaskHandler, TaskContext, TaskResponse } from '../index';

export class WeatherHandler extends TaskHandler {
  readonly type = 'tools.weather';

  async handle(payload: any, context: TaskContext): Promise<TaskResponse<any>> {
    const startTime = this.startTime();

    try {
      const settings = payload.settings || {};
      const inputText = payload.text || '';
      const inputData = payload.data || {};
      
    // ─── Browser Automation Mode ───────────────────────────────────
    const axios = require('axios');
    const action = settings.action || 'current';

    // Extract fields - also try to detect city from input text if not set
    const city = settings.city || inputData?.city || 'Mumbai';
    const units = settings.units || 'metric';

    // wttr.in expects city as path segment, not query param
    // Use ?format=j1 to get clean JSON instead of HTML
    const finalUrl = `https://wttr.in/${encodeURIComponent(city)}?format=j1`;

    console.log(`[Weather] Fetching from: ${finalUrl}`);

    const response = await axios.get(finalUrl, {
      headers: { 'User-Agent': 'OLAI-Automation/1.0' },
      timeout: 30000,
    });

    const isJson = typeof response.data === 'object';
    let summaryText = isJson ? JSON.stringify(response.data).substring(0, 500) : String(response.data).substring(0, 500);

    // Build a clean human-readable summary from weatherAPI JSON
    if (isJson && response.data.current_condition?.[0]) {
      const cond = response.data.current_condition[0];
      const tempC = units === 'metric' ? cond.temp_C : cond.temp_F;
      const tempUnit = units === 'metric' ? '°C' : '°F';
      const desc = cond.weatherDesc?.[0]?.value || 'N/A';
      const humidity = cond.humidity || 'N/A';
      const windSpeed = units === 'metric' ? `${cond.windspeedKmph} km/h` : `${cond.windspeedMiles} mph`;
      const feelsLike = units === 'metric' ? cond.FeelsLikeC : cond.FeelsLikeF;
      
      summaryText = `🌤 Weather in ${city}: ${tempC}${tempUnit} (feels like ${feelsLike}${tempUnit}), ${desc}. Humidity: ${humidity}%, Wind: ${windSpeed}`;
    }

    return {
      success: true,
      data: {
        text: summaryText,
        data: isJson ? response.data : summaryText,
      },
      executionTime: this.endTime(startTime),
    };
    } catch (error: any) {
      return {
        success: false,
        error: error.message || 'Weather Lookup execution failed',
        executionTime: this.endTime(startTime),
      };
    }
  }
}
