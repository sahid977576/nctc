import { useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import { Search, Mail, RefreshCw, Trash2, UserCheck, UserX, Loader2 } from "lucide-react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

interface PromoSubscriber {
  id: string;
  email: string;
  is_active: boolean;
  source: string;
  subscribed_at: string;
  unsubscribed_at: string | null;
}

const AdminPromoSubscribers = () => {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [subscribers, setSubscribers] = useState<PromoSubscriber[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const fetchSubscribers = async () => {
    setIsLoading(true);
    const { data, error } = await supabase
      .from("promo_subscribers")
      .select("id, email, is_active, source, subscribed_at, unsubscribed_at")
      .order("subscribed_at", { ascending: false });

    if (error) {
      toast({ title: "Could not load subscribers", description: error.message, variant: "destructive" });
    } else {
      setSubscribers(data || []);
    }
    setIsLoading(false);
  };

  useEffect(() => {
    fetchSubscribers();
  }, []);

  const updateSubscriber = async (subscriber: PromoSubscriber) => {
    setUpdatingId(subscriber.id);
    const nextActive = !subscriber.is_active;
    const { error } = await supabase
      .from("promo_subscribers")
      .update({
        is_active: nextActive,
        unsubscribed_at: nextActive ? null : new Date().toISOString(),
      })
      .eq("id", subscriber.id);

    if (error) {
      toast({ title: "Could not update subscriber", description: error.message, variant: "destructive" });
    } else {
      setSubscribers((current) => current.map((item) => (
        item.id === subscriber.id
          ? { ...item, is_active: nextActive, unsubscribed_at: nextActive ? null : new Date().toISOString() }
          : item
      )));
      toast({ title: nextActive ? "Subscriber reactivated" : "Subscriber paused" });
    }
    setUpdatingId(null);
  };

  const deleteSubscriber = async (subscriber: PromoSubscriber) => {
    if (!window.confirm(`Remove ${subscriber.email} from the subscriber list?`)) return;
    setUpdatingId(subscriber.id);
    const { error } = await supabase.from("promo_subscribers").delete().eq("id", subscriber.id);

    if (error) {
      toast({ title: "Could not remove subscriber", description: error.message, variant: "destructive" });
    } else {
      setSubscribers((current) => current.filter((item) => item.id !== subscriber.id));
      toast({ title: "Subscriber removed" });
    }
    setUpdatingId(null);
  };

  const filteredSubscribers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return subscribers;
    return subscribers.filter((subscriber) => subscriber.email.toLowerCase().includes(query));
  }, [searchQuery, subscribers]);

  const activeCount = subscribers.filter((subscriber) => subscriber.is_active).length;

  return (
    <DashboardLayout role="admin" userName={profile?.full_name || "Admin"} userSubtitle="Administrator">
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-display font-bold">Promotional Subscribers</h1>
            <p className="text-muted-foreground">Manage people who opted in to receive course offers and updates.</p>
          </div>
          <Button variant="outline" onClick={fetchSubscribers} disabled={isLoading} className="gap-2">
            <RefreshCw className={isLoading ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
            Refresh
          </Button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Card>
            <CardContent className="flex items-center gap-4 p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Mail className="h-5 w-5" />
              </div>
              <div>
                <p className="text-2xl font-bold">{subscribers.length}</p>
                <p className="text-sm text-muted-foreground">Total subscribers</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex items-center gap-4 p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-success/10 text-success">
                <UserCheck className="h-5 w-5" />
              </div>
              <div>
                <p className="text-2xl font-bold">{activeCount}</p>
                <p className="text-sm text-muted-foreground">Active recipients</p>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Subscriber list</CardTitle>
            <CardDescription>Only active subscribers are included when you choose Promotional Subscribers in Send Email.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="relative mb-5 max-w-md">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search by email address"
                className="pl-9"
              />
            </div>

            {isLoading ? (
              <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
            ) : filteredSubscribers.length === 0 ? (
              <div className="py-12 text-center text-muted-foreground">
                <Mail className="mx-auto mb-3 h-10 w-10" />
                <p>{searchQuery ? "No matching subscribers found." : "No promotional subscribers yet."}</p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Email</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Joined</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredSubscribers.map((subscriber) => {
                      const isUpdating = updatingId === subscriber.id;
                      return (
                        <TableRow key={subscriber.id}>
                          <TableCell className="font-medium">{subscriber.email}</TableCell>
                          <TableCell>
                            <Badge variant={subscriber.is_active ? "default" : "secondary"}>
                              {subscriber.is_active ? "Active" : "Paused"}
                            </Badge>
                          </TableCell>
                          <TableCell>{format(new Date(subscriber.subscribed_at), "MMM d, yyyy")}</TableCell>
                          <TableCell>
                            <div className="flex justify-end gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={isUpdating}
                                onClick={() => updateSubscriber(subscriber)}
                                title={subscriber.is_active ? "Pause subscriber" : "Reactivate subscriber"}
                              >
                                {subscriber.is_active ? <UserX className="mr-1 h-3.5 w-3.5" /> : <UserCheck className="mr-1 h-3.5 w-3.5" />}
                                {subscriber.is_active ? "Pause" : "Activate"}
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                disabled={isUpdating}
                                onClick={() => deleteSubscriber(subscriber)}
                                className="text-destructive hover:text-destructive"
                                title="Remove subscriber"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default AdminPromoSubscribers;