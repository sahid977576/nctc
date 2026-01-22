import { useState, useCallback } from "react";
import { z } from "zod";

interface ValidationError {
  [key: string]: string;
}

interface UseFormValidationProps<T> {
  schema: z.ZodSchema<T>;
  onSubmit: (data: T) => void | Promise<void>;
}

/**
 * Hook for form validation with real-time error messages
 */
export function useFormValidation<T extends Record<string, any>>({
  schema,
  onSubmit,
}: UseFormValidationProps<T>) {
  const [errors, setErrors] = useState<ValidationError>({});
  const [touched, setTouched] = useState<Set<string>>(new Set());
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validateField = useCallback(
    (name: string, value: any, allValues: T) => {
      try {
        const result = schema.safeParse({ ...allValues, [name]: value });
        
        if (!result.success) {
          const fieldError = result.error.errors.find(e => e.path[0] === name);
          if (fieldError) {
            setErrors(prev => ({ ...prev, [name]: fieldError.message }));
            return false;
          }
        }
        
        setErrors(prev => {
          const { [name]: _, ...rest } = prev;
          return rest;
        });
        return true;
      } catch {
        return true;
      }
    },
    [schema]
  );

  const handleBlur = useCallback(
    (name: string, value: any, allValues: T) => {
      setTouched(prev => new Set(prev).add(name));
      validateField(name, value, allValues);
    },
    [validateField]
  );

  const handleChange = useCallback(
    (name: string, value: any, allValues: T) => {
      if (touched.has(name)) {
        validateField(name, value, allValues);
      }
    },
    [touched, validateField]
  );

  const validateAll = useCallback(
    (values: T): boolean => {
      const result = schema.safeParse(values);
      
      if (!result.success) {
        const newErrors: ValidationError = {};
        result.error.errors.forEach(err => {
          const field = String(err.path[0]);
          if (!newErrors[field]) {
            newErrors[field] = err.message;
          }
        });
        setErrors(newErrors);
        
        // Mark all fields as touched
        const allFields = new Set(Object.keys(values));
        setTouched(allFields);
        
        return false;
      }
      
      setErrors({});
      return true;
    },
    [schema]
  );

  const handleSubmit = useCallback(
    async (values: T) => {
      if (!validateAll(values)) {
        return;
      }

      setIsSubmitting(true);
      try {
        await onSubmit(values);
      } finally {
        setIsSubmitting(false);
      }
    },
    [validateAll, onSubmit]
  );

  const resetValidation = useCallback(() => {
    setErrors({});
    setTouched(new Set());
  }, []);

  const getFieldError = useCallback(
    (name: string): string | undefined => {
      return touched.has(name) ? errors[name] : undefined;
    },
    [errors, touched]
  );

  const hasError = useCallback(
    (name: string): boolean => {
      return touched.has(name) && !!errors[name];
    },
    [errors, touched]
  );

  return {
    errors,
    touched,
    isSubmitting,
    validateField,
    handleBlur,
    handleChange,
    validateAll,
    handleSubmit,
    resetValidation,
    getFieldError,
    hasError,
  };
}

/**
 * Common validation schemas
 */
export const validationSchemas = {
  course: z.object({
    title: z.string().min(1, "Course title is required").max(100, "Title must be less than 100 characters"),
    description: z.string().max(1000, "Description must be less than 1000 characters").optional(),
    duration_months: z.number().min(1, "Duration must be at least 1 month").max(60, "Duration must be less than 60 months"),
    price: z.number().min(0, "Price cannot be negative"),
    offer_price: z.number().min(0, "Offer price cannot be negative").nullable().optional(),
    is_active: z.boolean(),
  }),

  exam: z.object({
    title: z.string().min(1, "Exam title is required").max(100, "Title must be less than 100 characters"),
    description: z.string().max(500, "Description must be less than 500 characters").optional(),
    course_id: z.string().min(1, "Please select a course"),
    duration_minutes: z.number().min(5, "Duration must be at least 5 minutes").max(480, "Duration cannot exceed 8 hours"),
    total_marks: z.number().min(1, "Total marks must be at least 1").max(1000, "Total marks cannot exceed 1000"),
    passing_marks: z.number().min(0, "Passing marks cannot be negative"),
    start_date: z.string().optional(),
    end_date: z.string().optional(),
  }),

  lesson: z.object({
    title: z.string().min(1, "Lesson title is required").max(100, "Title must be less than 100 characters"),
    content: z.string().max(50000, "Content is too long").optional(),
    video_url: z.string().url("Please enter a valid URL").or(z.literal("")).optional(),
    duration_minutes: z.number().min(0, "Duration cannot be negative").optional(),
  }),

  comment: z.object({
    content: z.string().min(1, "Comment cannot be empty").max(2000, "Comment must be less than 2000 characters"),
  }),
};
