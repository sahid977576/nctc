import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { CreditCard, TestTube, Zap, Shield, CheckCircle2 } from "lucide-react";

const AdminPaymentSettings = () => {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [isLiveMode, setIsLiveMode] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    fetchPaymentMode();
  }, []);

  const fetchPaymentMode = async () => {
    try {
      const { data, error } = await supabase
        .from("payment_settings")
        .select("setting_value")
        .eq("setting_key", "payment_mode")
        .single();

      if (error) throw error;
      setIsLiveMode(data?.setting_value === "live");
    } catch (error) {
      console.error("Error fetching payment mode:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleModeChange = async (checked: boolean) => {
    setIsSaving(true);
    try {
      const { error } = await supabase
        .from("payment_settings")
        .update({ setting_value: checked ? "live" : "test" })
        .eq("setting_key", "payment_mode");

      if (error) throw error;

      setIsLiveMode(checked);
      toast({
        title: "Payment mode updated",
        description: `Switched to ${checked ? "Live" : "Test"} mode successfully.`,
      });
    } catch (error: any) {
      toast({
        title: "Error updating payment mode",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <DashboardLayout role="admin" userName={profile?.full_name || "Admin"}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-display font-bold">Payment Settings</h1>
          <p className="text-muted-foreground">Configure Cashfree payment gateway settings</p>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
          </div>
        ) : (
          <div className="grid gap-6">
            {/* Current Mode Status */}
            <Card className={`border-2 ${isLiveMode ? 'border-green-500/50 bg-green-500/5' : 'border-yellow-500/50 bg-yellow-500/5'}`}>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className={`w-14 h-14 rounded-xl flex items-center justify-center ${isLiveMode ? 'bg-green-500/20' : 'bg-yellow-500/20'}`}>
                      {isLiveMode ? (
                        <Zap className="w-7 h-7 text-green-600" />
                      ) : (
                        <TestTube className="w-7 h-7 text-yellow-600" />
                      )}
                    </div>
                    <div>
                      <h2 className="text-xl font-bold flex items-center gap-2">
                        {isLiveMode ? "Live Mode" : "Test Mode"}
                        <Badge variant={isLiveMode ? "default" : "secondary"} className={isLiveMode ? "bg-green-500" : "bg-yellow-500"}>
                          {isLiveMode ? "Active" : "Testing"}
                        </Badge>
                      </h2>
                      <p className="text-muted-foreground">
                        {isLiveMode 
                          ? "Real payments are being processed. Transactions will charge actual cards."
                          : "Test mode is active. Use test cards to simulate transactions."
                        }
                      </p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Mode Toggle Card */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CreditCard className="w-5 h-5" />
                  Payment Mode
                </CardTitle>
                <CardDescription>
                  Toggle between test and live payment processing
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex items-center justify-between p-6 rounded-xl border-2 border-dashed">
                  <div className="flex items-center gap-4">
                    <TestTube className={`w-6 h-6 ${!isLiveMode ? 'text-yellow-600' : 'text-muted-foreground'}`} />
                    <div>
                      <p className="font-semibold">Test Mode</p>
                      <p className="text-sm text-muted-foreground">For development & testing</p>
                    </div>
                  </div>
                  <Switch
                    checked={isLiveMode}
                    onCheckedChange={handleModeChange}
                    disabled={isSaving}
                    className="data-[state=checked]:bg-green-500"
                  />
                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <p className="font-semibold">Live Mode</p>
                      <p className="text-sm text-muted-foreground">Real transactions</p>
                    </div>
                    <Zap className={`w-6 h-6 ${isLiveMode ? 'text-green-600' : 'text-muted-foreground'}`} />
                  </div>
                </div>

                {/* API Keys Status */}
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="p-4 rounded-lg border bg-muted/30">
                    <div className="flex items-center gap-2 mb-3">
                      <TestTube className="w-5 h-5 text-yellow-600" />
                      <h3 className="font-semibold">Test Credentials</h3>
                    </div>
                    <div className="space-y-2 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Key ID:</span>
                        <Badge variant="outline" className="flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3 text-green-500" />
                          Configured
                        </Badge>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Key Secret:</span>
                        <Badge variant="outline" className="flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3 text-green-500" />
                          Configured
                        </Badge>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 rounded-lg border bg-muted/30">
                    <div className="flex items-center gap-2 mb-3">
                      <Zap className="w-5 h-5 text-green-600" />
                      <h3 className="font-semibold">Live Credentials</h3>
                    </div>
                    <div className="space-y-2 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Key ID:</span>
                        <Badge variant="outline" className="flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3 text-green-500" />
                          Configured
                        </Badge>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Key Secret:</span>
                        <Badge variant="outline" className="flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3 text-green-500" />
                          Configured
                        </Badge>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Security Notice */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Shield className="w-5 h-5" />
                  Security Information
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 mt-0.5 text-green-500 flex-shrink-0" />
                    <span>API keys are securely stored and never exposed to the client.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 mt-0.5 text-green-500 flex-shrink-0" />
                    <span>All payment verifications are done server-side using Razorpay's signature verification.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 mt-0.5 text-green-500 flex-shrink-0" />
                    <span>Test mode uses separate credentials to prevent accidental live transactions.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 mt-0.5 text-green-500 flex-shrink-0" />
                    <span>Switching modes takes effect immediately for all new transactions.</span>
                  </li>
                </ul>
              </CardContent>
            </Card>

            {/* Test Cards Info */}
            {!isLiveMode && (
              <Card>
                <CardHeader>
                  <CardTitle>Test Card Numbers</CardTitle>
                  <CardDescription>Use these cards to test payments in test mode</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid md:grid-cols-2 gap-4 text-sm">
                    <div className="p-4 rounded-lg bg-muted/50">
                      <p className="font-mono text-lg mb-1">4111 1111 1111 1111</p>
                      <p className="text-muted-foreground">Successful payment</p>
                    </div>
                    <div className="p-4 rounded-lg bg-muted/50">
                      <p className="font-mono text-lg mb-1">5267 3181 8797 5449</p>
                      <p className="text-muted-foreground">Mastercard test</p>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground mt-4">
                    Use any future expiry date and any 3-digit CVV for test transactions.
                  </p>
                </CardContent>
              </Card>
            )}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default AdminPaymentSettings;
