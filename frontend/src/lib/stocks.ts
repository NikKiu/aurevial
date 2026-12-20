export interface PopularStockEntry {
  ticker: string;
  name: string;
  region: "US" | "DE";
  sector: string;
}

export const POPULAR_STOCKS: PopularStockEntry[] = [
  { ticker: "AAPL", name: "Apple Inc.", region: "US", sector: "Technology" },
  { ticker: "NVDA", name: "NVIDIA Corp.", region: "US", sector: "Semiconductors" },
  { ticker: "MSFT", name: "Microsoft Corp.", region: "US", sector: "Technology" },
  { ticker: "AMZN", name: "Amazon.com Inc.", region: "US", sector: "Consumer Cyclical" },
  { ticker: "GOOGL", name: "Alphabet Inc.", region: "US", sector: "Communication" },
  { ticker: "META", name: "Meta Platforms Inc.", region: "US", sector: "Communication" },
  { ticker: "TSLA", name: "Tesla Inc.", region: "US", sector: "Automotive" },
  { ticker: "LLY", name: "Eli Lilly and Co.", region: "US", sector: "Healthcare" },
  { ticker: "SAP.DE", name: "SAP SE", region: "DE", sector: "Technology" },
  { ticker: "SIE.DE", name: "Siemens AG", region: "DE", sector: "Industrials" },
  { ticker: "ALV.DE", name: "Allianz SE", region: "DE", sector: "Financial Services" },
  { ticker: "DTE.DE", name: "Deutsche Telekom AG", region: "DE", sector: "Communication" },
  { ticker: "IFX.DE", name: "Infineon Technologies AG", region: "DE", sector: "Semiconductors" },
  { ticker: "RHM.DE", name: "Rheinmetall AG", region: "DE", sector: "Defense & Industrials" },
  { ticker: "MBG.DE", name: "Mercedes-Benz Group AG", region: "DE", sector: "Automotive" },
  { ticker: "BAS.DE", name: "BASF SE", region: "DE", sector: "Basic Materials" },
];
