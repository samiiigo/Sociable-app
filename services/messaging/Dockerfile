# --- Build stage: compile and package the Spring Boot jar ---
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app

COPY pom.xml .
RUN mvn -q -B dependency:go-offline

# Build the application 
COPY src ./src
RUN mvn -q -B clean package -DskipTests

# --- Runtime stage: run the jar on a slim JRE ---
FROM eclipse-temurin:21-jre
WORKDIR /app

COPY --from=build /app/target/sociable-messaging-0.0.1-SNAPSHOT.jar app.jar

EXPOSE 8081
ENTRYPOINT ["java", "-jar", "app.jar"]
