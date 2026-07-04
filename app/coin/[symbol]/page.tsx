import CoinView from "@/components/CoinView";

export default function CoinPage({ params }: { params: { symbol: string } }) {
  const symbol = decodeURIComponent(params.symbol).toUpperCase().replace(/[^A-Z0-9]/g, "");
  return <CoinView symbol={symbol} />;
}
