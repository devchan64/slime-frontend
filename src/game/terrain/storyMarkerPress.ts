/** 같은 목표가 다시 그려져도 유지한다. 한 번 무효화된 누름은 새 입력에서만 교체한다. */
export class StoryMarkerPress {
  private invalid = false;

  constructor(private readonly identity:string, readonly identifier:number) {}

  observe(currentIdentity:string | undefined):boolean {
    if (currentIdentity !== this.identity) this.invalid = true;
    return !this.invalid;
  }
}
