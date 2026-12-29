import { providerMode } from "@/lib/ai/provider";
import WriteStep from "@/components/WriteStep";
export default function Page() {
  return <WriteStep mode={providerMode} />;
}
