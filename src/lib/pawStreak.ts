/** Seri patisinin dolu parçaları: önce taban, sonra parmaklar; bir haftada pati tamamen dolar. */
const STEPS = [1, 2, 3, 5, 7];

export function pawFill(streak: number): number {
  return STEPS.filter((d) => streak >= d).length;
}
