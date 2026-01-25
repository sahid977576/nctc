import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { CreditCard, IndianRupee, CheckCircle, Clock, Settings, XCircle, RefreshCw } from "lucide-react";

interface Payment {
  id: string;
  amount: number;
  status: string;
  payment_date: string;
  razorpay_payment_id: string | null;
  razorpay_order_id: string | null;
  enrollment: {
    student: { full_name: string } | null;
    course: { title: string } | null;
  } | null;
}

const AdminPayments = () => {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [payments, setPayments] = useState<Payment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [updatingPaymentId, setUpdatingPaymentId] = useState<string | null>(null);

  useEffect(() => {
    fetchPayments();
  }, []);

  const fetchPayments = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from("payments")
        .select(`
          id,
          amount,
          status,
          payment_date,
          razorpay_payment_id,
          razorpay_order_id,
          enrollment:enrollments!payments_enrollment_id_fkey (
            student:profiles!enrollments_student_id_fkey (full_name),
            course:courses!enrollments_course_id_fkey (title)
          )
        `)
        .order("payment_date", { ascending: false });

      if (error) throw error;
      setPayments(data || []);
    } catch (error) {
      console.error("Error fetching payments:", error);
      // Fallback query without explicit FK names
      const { data } = await supabase
        .from("payments")
        .select("*")
        .order("payment_date", { ascending: false });
      
      if (data) {
        // Fetch related data separately
        const enrichedPayments = await Promise.all(
          data.map(async (payment) => {
            const { data: enrollment } = await supabase
              .from("enrollments")
              .select("student_id, course_id")
              .eq("id", payment.enrollment_id)
              .single();

            let student = null;
            let course = null;

            if (enrollment) {
              const { data: studentData } = await supabase
                .from("profiles")
                .select("full_name")
                .eq("id", enrollment.student_id)
                .single();
              student = studentData;

              const { data: courseData } = await supabase
                .from("courses")
                .select("title")
                .eq("id", enrollment.course_id)
                .single();
              course = courseData;
            }

            return {
              ...payment,
              enrollment: { student, course }
            };
          })
        );
        setPayments(enrichedPayments);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleStatusChange = async (paymentId: string, newStatus: "pending" | "success" | "failed") => {
    setUpdatingPaymentId(paymentId);
    try {
      const { error } = await supabase
        .from("payments")
        .update({ status: newStatus })
        .eq("id", paymentId);

      if (error) throw error;

      // If status is success, also update the enrollment status to active
      if (newStatus === "success") {
        const payment = payments.find(p => p.id === paymentId);
        if (payment) {
          const { data: paymentData } = await supabase
            .from("payments")
            .select("enrollment_id")
            .eq("id", paymentId)
            .single();

          if (paymentData) {
            await supabase
              .from("enrollments")
              .update({ status: "active" })
              .eq("id", paymentData.enrollment_id);
          }
        }
      }

      toast({
        title: "Payment status updated",
        description: `Payment marked as ${newStatus}`,
      });

      fetchPayments();
    } catch (error: any) {
      toast({
        title: "Error updating payment",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setUpdatingPaymentId(null);
    }
  };

  const totalRevenue = payments.filter(p => p.status === "success").reduce((sum, p) => sum + p.amount, 0);
  const successfulCount = payments.filter(p => p.status === "success").length;
  const pendingCount = payments.filter(p => p.status === "pending").length;
  const failedCount = payments.filter(p => p.status === "failed").length;

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "success":
        return <Badge className="bg-green-500/10 text-green-600 border-green-500/20"><CheckCircle className="w-3 h-3 mr-1" />Success</Badge>;
      case "pending":
        return <Badge className="bg-yellow-500/10 text-yellow-600 border-yellow-500/20"><Clock className="w-3 h-3 mr-1" />Pending</Badge>;
      case "failed":
        return <Badge className="bg-red-500/10 text-red-600 border-red-500/20"><XCircle className="w-3 h-3 mr-1" />Failed</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  return (
    <DashboardLayout role="admin" userName={profile?.full_name || "Admin"}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <h1 className="text-2xl font-display font-bold">Payments Management</h1>
          <div className="flex gap-2">
            <Button variant="outline" onClick={fetchPayments} disabled={isLoading}>
              <RefreshCw className={`w-4 h-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Button asChild>
              <Link to="/admin/payments/settings">
                <Settings className="w-4 h-4 mr-2" />
                Payment Settings
              </Link>
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card className="bg-gradient-to-br from-green-500/10 to-green-600/5 border-green-500/20">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-green-500/20 flex items-center justify-center">
                  <IndianRupee className="w-6 h-6 text-green-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold">₹{totalRevenue.toLocaleString()}</p>
                  <p className="text-sm text-muted-foreground">Total Revenue</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="bg-gradient-to-br from-blue-500/10 to-blue-600/5 border-blue-500/20">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-blue-500/20 flex items-center justify-center">
                  <CheckCircle className="w-6 h-6 text-blue-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{successfulCount}</p>
                  <p className="text-sm text-muted-foreground">Successful</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="bg-gradient-to-br from-yellow-500/10 to-yellow-600/5 border-yellow-500/20">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-yellow-500/20 flex items-center justify-center">
                  <Clock className="w-6 h-6 text-yellow-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{pendingCount}</p>
                  <p className="text-sm text-muted-foreground">Pending</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="bg-gradient-to-br from-red-500/10 to-red-600/5 border-red-500/20">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-red-500/20 flex items-center justify-center">
                  <XCircle className="w-6 h-6 text-red-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{failedCount}</p>
                  <p className="text-sm text-muted-foreground">Failed</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="w-5 h-5" />
              All Payments ({payments.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
              </div>
            ) : payments.length === 0 ? (
              <div className="text-center py-12">
                <CreditCard className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold mb-2">No Payments Yet</h3>
                <p className="text-muted-foreground">Payments will appear here when students enroll in paid courses.</p>
              </div>
            ) : (
              <div className="overflow-x-auto -mx-4 sm:mx-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Student</TableHead>
                      <TableHead className="hidden sm:table-cell">Course</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead className="hidden lg:table-cell">Transaction ID</TableHead>
                      <TableHead className="hidden sm:table-cell">Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {payments.map((payment) => (
                      <TableRow key={payment.id}>
                        <TableCell className="text-xs sm:text-sm">{new Date(payment.payment_date).toLocaleDateString()}</TableCell>
                        <TableCell>{payment.enrollment?.student?.full_name || "N/A"}</TableCell>
                        <TableCell className="hidden sm:table-cell">{payment.enrollment?.course?.title || "N/A"}</TableCell>
                        <TableCell className="font-semibold">₹{payment.amount.toLocaleString()}</TableCell>
                        <TableCell className="hidden lg:table-cell font-mono text-xs">
                          {payment.razorpay_payment_id || payment.razorpay_order_id || "-"}
                        </TableCell>
                        <TableCell className="hidden sm:table-cell">{getStatusBadge(payment.status)}</TableCell>
                        <TableCell className="text-right">
                          <Select
                            value={payment.status}
                            onValueChange={(value) => handleStatusChange(payment.id, value as "pending" | "success" | "failed")}
                            disabled={updatingPaymentId === payment.id}
                          >
                            <SelectTrigger className="w-24 sm:w-32">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="pending">Pending</SelectItem>
                              <SelectItem value="success">Success</SelectItem>
                              <SelectItem value="failed">Failed</SelectItem>
                            </SelectContent>
                          </Select>
                        </TableCell>
                      </TableRow>
                    ))}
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

export default AdminPayments;