import axios from 'axios';

const irctcClient = axios.create({
  baseURL: 'https://www.irctc.co.in',
  timeout: 30000,
  headers: {
    Accept: 'application/json, text/plain, */*',
    'User-Agent':
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    Referer: 'https://www.irctc.co.in/online-charts/',
    Origin: 'https://www.irctc.co.in',
  },
});

export default irctcClient;
