import { useState } from "react";
import { useParams, Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Plus, ArrowLeft, Edit, Trash2, GripVertical, CheckCircle2 } from "lucide-react";

const TeacherExamQuestions = () => {
  const { examId } = useParams<{ examId: string }>();
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<any>(null);
  const [formData, setFormData] = useState({
    question_text: "",
    question_type: "multiple_choice",
    options: ["", "", "", ""],
    correct_answer: "",
    marks: 1,
  });

  // Fetch exam details
  const { data: exam } = useQuery({
    queryKey: ["exam", examId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("exams")
        .select("*, courses(title)")
        .eq("id", examId)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!examId,
  });

  // Fetch questions
  const { data: questions = [], isLoading } = useQuery({
    queryKey: ["exam-questions", examId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("exam_questions")
        .select("*")
        .eq("exam_id", examId)
        .order("question_order", { ascending: true });
      if (error) throw error;
      return data;
    },
    enabled: !!examId,
  });

  // Create question mutation
  const createQuestion = useMutation({
    mutationFn: async (data: typeof formData) => {
      const { error } = await supabase.from("exam_questions").insert({
        exam_id: examId,
        question_text: data.question_text,
        question_type: data.question_type,
        options: data.question_type === "multiple_choice" ? data.options.filter(o => o.trim()) : null,
        correct_answer: data.correct_answer,
        marks: data.marks,
        question_order: questions.length,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["exam-questions"] });
      setIsCreateOpen(false);
      resetForm();
      toast({ title: "Question added successfully!" });
    },
    onError: (error: any) => {
      toast({ title: "Error adding question", description: error.message, variant: "destructive" });
    },
  });

  // Update question mutation
  const updateQuestion = useMutation({
    mutationFn: async (data: typeof formData & { id: string }) => {
      const { id, ...rest } = data;
      const { error } = await supabase.from("exam_questions").update({
        question_text: rest.question_text,
        question_type: rest.question_type,
        options: rest.question_type === "multiple_choice" ? rest.options.filter(o => o.trim()) : null,
        correct_answer: rest.correct_answer,
        marks: rest.marks,
      }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["exam-questions"] });
      setEditingQuestion(null);
      resetForm();
      toast({ title: "Question updated successfully!" });
    },
    onError: (error: any) => {
      toast({ title: "Error updating question", description: error.message, variant: "destructive" });
    },
  });

  // Delete question mutation
  const deleteQuestion = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("exam_questions").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["exam-questions"] });
      toast({ title: "Question deleted successfully!" });
    },
    onError: (error: any) => {
      toast({ title: "Error deleting question", description: error.message, variant: "destructive" });
    },
  });

  const resetForm = () => {
    setFormData({
      question_text: "",
      question_type: "multiple_choice",
      options: ["", "", "", ""],
      correct_answer: "",
      marks: 1,
    });
  };

  const handleEdit = (question: any) => {
    setEditingQuestion(question);
    const options = question.options || ["", "", "", ""];
    while (options.length < 4) options.push("");
    setFormData({
      question_text: question.question_text,
      question_type: question.question_type,
      options,
      correct_answer: question.correct_answer,
      marks: question.marks,
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingQuestion) {
      updateQuestion.mutate({ ...formData, id: editingQuestion.id });
    } else {
      createQuestion.mutate(formData);
    }
  };

  const updateOption = (index: number, value: string) => {
    const newOptions = [...formData.options];
    newOptions[index] = value;
    setFormData({ ...formData, options: newOptions });
  };

  const totalMarks = questions.reduce((acc: number, q: any) => acc + q.marks, 0);

  const QuestionForm = () => (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="question_text">Question *</Label>
        <Textarea
          id="question_text"
          value={formData.question_text}
          onChange={(e) => setFormData({ ...formData, question_text: e.target.value })}
          placeholder="Enter your question"
          rows={3}
          required
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="question_type">Question Type *</Label>
          <Select value={formData.question_type} onValueChange={(v) => setFormData({ ...formData, question_type: v })}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="multiple_choice">Multiple Choice</SelectItem>
              <SelectItem value="true_false">True/False</SelectItem>
              <SelectItem value="short_answer">Short Answer</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="marks">Marks *</Label>
          <Input
            id="marks"
            type="number"
            min={1}
            value={formData.marks}
            onChange={(e) => setFormData({ ...formData, marks: parseInt(e.target.value) })}
            required
          />
        </div>
      </div>

      {formData.question_type === "multiple_choice" && (
        <div className="space-y-3">
          <Label>Options *</Label>
          {formData.options.map((option, index) => (
            <div key={index} className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-muted flex items-center justify-center text-sm font-medium">
                {String.fromCharCode(65 + index)}
              </span>
              <Input
                value={option}
                onChange={(e) => updateOption(index, e.target.value)}
                placeholder={`Option ${String.fromCharCode(65 + index)}`}
              />
              {formData.correct_answer === option && option && (
                <CheckCircle2 className="w-5 h-5 text-green-500" />
              )}
            </div>
          ))}
        </div>
      )}

      {formData.question_type === "true_false" && (
        <div className="space-y-2">
          <Label>Correct Answer *</Label>
          <Select value={formData.correct_answer} onValueChange={(v) => setFormData({ ...formData, correct_answer: v })}>
            <SelectTrigger>
              <SelectValue placeholder="Select correct answer" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="True">True</SelectItem>
              <SelectItem value="False">False</SelectItem>
            </SelectContent>
          </Select>
        </div>
      )}

      {formData.question_type === "multiple_choice" && (
        <div className="space-y-2">
          <Label>Correct Answer *</Label>
          <Select value={formData.correct_answer} onValueChange={(v) => setFormData({ ...formData, correct_answer: v })}>
            <SelectTrigger>
              <SelectValue placeholder="Select correct answer" />
            </SelectTrigger>
            <SelectContent>
              {formData.options.filter(o => o.trim()).map((option, index) => (
                <SelectItem key={index} value={option}>{option}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {formData.question_type === "short_answer" && (
        <div className="space-y-2">
          <Label htmlFor="correct_answer">Correct Answer / Keywords *</Label>
          <Input
            id="correct_answer"
            value={formData.correct_answer}
            onChange={(e) => setFormData({ ...formData, correct_answer: e.target.value })}
            placeholder="Enter the correct answer or key phrases"
            required
          />
        </div>
      )}

      <div className="flex justify-end gap-2 pt-4">
        <Button type="button" variant="outline" onClick={() => {
          setIsCreateOpen(false);
          setEditingQuestion(null);
          resetForm();
        }}>
          Cancel
        </Button>
        <Button type="submit" disabled={createQuestion.isPending || updateQuestion.isPending}>
          {editingQuestion ? "Update Question" : "Add Question"}
        </Button>
      </div>
    </form>
  );

  return (
    <DashboardLayout role="teacher" userName={profile?.full_name || "Teacher"} userSubtitle="Teacher">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" asChild>
              <Link to="/teacher/exams">
                <ArrowLeft className="w-5 h-5" />
              </Link>
            </Button>
            <div>
              <h1 className="text-2xl font-bold text-foreground">{exam?.title}</h1>
              <p className="text-muted-foreground">{exam?.courses?.title} • {questions.length} questions • {totalMarks}/{exam?.total_marks} marks</p>
            </div>
          </div>
          <Dialog open={isCreateOpen || !!editingQuestion} onOpenChange={(open) => {
            if (!open) {
              setIsCreateOpen(false);
              setEditingQuestion(null);
              resetForm();
            } else {
              setIsCreateOpen(true);
            }
          }}>
            <DialogTrigger asChild>
              <Button className="gap-2">
                <Plus className="w-4 h-4" />
                Add Question
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{editingQuestion ? "Edit Question" : "Add New Question"}</DialogTitle>
                <DialogDescription>
                  {editingQuestion ? "Update the question details" : "Create a new question for this exam"}
                </DialogDescription>
              </DialogHeader>
              <QuestionForm />
            </DialogContent>
          </Dialog>
        </div>

        {/* Questions List */}
        {isLoading ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        ) : questions.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <Plus className="w-12 h-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No Questions Yet</h3>
              <p className="text-muted-foreground text-center mb-4">
                Add questions to this exam
              </p>
              <Button onClick={() => setIsCreateOpen(true)} className="gap-2">
                <Plus className="w-4 h-4" />
                Add Question
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {questions.map((question: any, index: number) => (
              <Card key={question.id}>
                <CardContent className="pt-6">
                  <div className="flex gap-4">
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-sm font-bold text-primary">
                        {index + 1}
                      </div>
                      <GripVertical className="w-4 h-4 text-muted-foreground cursor-move" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-start justify-between gap-4 mb-3">
                        <div>
                          <p className="font-medium text-foreground">{question.question_text}</p>
                          <div className="flex gap-2 mt-2">
                            <Badge variant="outline">{question.question_type.replace("_", " ")}</Badge>
                            <Badge variant="secondary">{question.marks} marks</Badge>
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <Button variant="ghost" size="icon" onClick={() => handleEdit(question)}>
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="text-destructive hover:text-destructive"
                            onClick={() => {
                              if (confirm("Delete this question?")) {
                                deleteQuestion.mutate(question.id);
                              }
                            }}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                      
                      {question.question_type === "multiple_choice" && question.options && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mt-3">
                          {(question.options as string[]).map((option: string, optIndex: number) => (
                            <div
                              key={optIndex}
                              className={`flex items-center gap-2 p-2 rounded-lg border ${
                                option === question.correct_answer
                                  ? "bg-green-500/10 border-green-500/30"
                                  : "bg-muted/50"
                              }`}
                            >
                              <span className="w-5 h-5 rounded-full bg-background flex items-center justify-center text-xs font-medium">
                                {String.fromCharCode(65 + optIndex)}
                              </span>
                              <span className="text-sm">{option}</span>
                              {option === question.correct_answer && (
                                <CheckCircle2 className="w-4 h-4 text-green-500 ml-auto" />
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      {question.question_type === "true_false" && (
                        <p className="text-sm text-muted-foreground mt-2">
                          Correct: <span className="font-medium text-green-500">{question.correct_answer}</span>
                        </p>
                      )}

                      {question.question_type === "short_answer" && (
                        <p className="text-sm text-muted-foreground mt-2">
                          Answer: <span className="font-medium text-green-500">{question.correct_answer}</span>
                        </p>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default TeacherExamQuestions;