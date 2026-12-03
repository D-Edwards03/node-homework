const { userSchema } = require("../validation/userSchema");
const { taskSchema, patchTaskSchema } = require("../validation/taskSchema");

describe("user object validation tests", () => {
  it("1. doesn't permit a trivial password", () => {
    const { error } = userSchema.validate(
      { name: "Bob", email: "bob@sample.com", password: "password" },
      { abortEarly: false },
    );
    expect(
      error.details.find((detail) => detail.context.key == "password"),
    ).toBeDefined();
  });

  it("2. requires that an email be specified", () => {
    const { error } = userSchema.validate(
      { name: "Bob", password: "Password123!" },
      { abortEarly: false },
    );
    expect(
      error.details.find((detail) => detail.context.key == "email"),
    ).toBeDefined();
  });

  it("3. does not accept an invalid email", () => {
    const { error } = userSchema.validate(
      { name: "Bob", email: "not-an-email", password: "Password123!" },
      { abortEarly: false },
    );
    expect(
      error.details.find((detail) => detail.context.key == "email"),
    ).toBeDefined();
  });

  it("4. requires a password", () => {
    const { error } = userSchema.validate(
      { name: "Bob", email: "bob@sample.com" },
      { abortEarly: false },
    );
    expect(
      error.details.find((detail) => detail.context.key == "password"),
    ).toBeDefined();
  });

  it("5. requires name", () => {
    const { error } = userSchema.validate(
      { email: "bob@sample.com", password: "Password123!" },
      { abortEarly: false },
    );
    expect(
      error.details.find((detail) => detail.context.key == "name"),
    ).toBeDefined();
  });

  it("6. requires the name to be valid (3 to 30 characters)", () => {
    const { error } = userSchema.validate(
      { name: "Bo", email: "bob@sample.com", password: "Password123!" },
      { abortEarly: false },
    );
    expect(
      error.details.find((detail) => detail.context.key == "name"),
    ).toBeDefined();
  });

  it("7. returns a falsy error for a valid user object", () => {
    const { error } = userSchema.validate(
      { name: "Bob", email: "bob@sample.com", password: "Password123!" },
      { abortEarly: false },
    );
    expect(error).toBeFalsy();
  });
});

describe("taskSchema validation tests", () => {
    it("8. requires a title", () => {
    const { error } = taskSchema.validate({}, { abortEarly: false });
    expect(
      error.details.find((detail) => detail.context.key == "title"),
    ).toBeDefined();
  });

  it("9. requires isCompleted to be valid if specified", () => {
    const { error } = taskSchema.validate(
      { title: "Test task", isCompleted: "not-a-boolean" },
      { abortEarly: false },
    );
    expect(
      error.details.find((detail) => detail.context.key == "isCompleted"),
    ).toBeDefined();
  });

  it("10. provides a default of false for isCompleted when not specified", () => {
    const { value } = taskSchema.validate(
      { title: "Test task" },
      { abortEarly: false },
    );
    expect(value.isCompleted).toBe(false);
  });

  it("11. keeps isCompleted as true when true is provided", () => {
    const { value } = taskSchema.validate(
      { title: "Test task", isCompleted: true },
      { abortEarly: false },
    );
    expect(value.isCompleted).toBe(true);
  });
});

describe("patchTaskSchema validation tests", () => {
  it("12. does not require a title", () => {
    const { error } = patchTaskSchema.validate( 
        { isCompleted: true },
        { abortEarly: false }
    );
    expect(error).toBeFalsy();
  });

  it("13. leaves isCompleted undefined when no value is provided", () => {
    const { value } = patchTaskSchema.validate(
      { title: "Updated title" },
      { abortEarly: false },
    );
    expect(value.isCompleted).toBeUndefined();
  });
});