# Spec To Sprint Compass

Treat the complete DayDay specification I provide as the authoritative requirements document.

Do not silently remove, simplify, or omit requirements to make implementation easier. Preserve all specified business rules, edge cases, permissions, workflows, calculations, notifications, reports, and export requirements.

Your first task is planning, not implementation.

Break the complete specification into implementation phases, identifying dependencies between features.

Create a requirements checklist so that every requested feature is accounted for.

Identify any technical limitations, dependencies, or requirements that cannot be implemented using the selected Lovable setup without additional services or configuration.

Identify any contradictions or unresolved decisions. Ask me about genuinely necessary decisions instead of inventing answers.

Recommend the smallest first implementation phase that establishes a functioning foundation for the complete application.

The first phase is an implementation milestone, not a replacement for the complete specification. Features scheduled for later phases must remain documented in the plan.

Do not add unrequested features. Do not claim that planned features have already been implemented. Prioritize a reliable, testable implementation over trying to generate everything in one operation.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://spec-to-sprint-compass.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/2f078a29-f801-4f6b-807b-caacea39d8cc).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
