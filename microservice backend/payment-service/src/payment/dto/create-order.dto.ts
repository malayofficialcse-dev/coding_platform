import { IsInt, IsOptional, IsString, Max, Min } from "class-validator";

export class CreateOrderDto {
  @IsString()
  courseId: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(3650)
  days?: number;

  @IsOptional()
  @IsString()
  enrollmentNumber?: string;
}
